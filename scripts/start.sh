#!/bin/bash
# markdown2tableView 启动脚本（PID 文件 + 端口管理）
# 自动清理旧进程 / 释放端口，后台拉起 server + web，记录真正监听端口的 PID。
# 用法：./scripts/start.sh   或   pnpm start

set -e

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_DIR="$PROJECT_ROOT/.pids"
LOG_DIR="$PROJECT_ROOT/logs"
mkdir -p "$PID_DIR" "$LOG_DIR"

# 端口可被环境变量覆盖（与 server PORT、vite port 保持一致）
SERVER_PORT=${SERVER_PORT:-4000}
WEB_PORT=${WEB_PORT:-5173}

# 按端口释放（清理任何占用端口的残留进程）
kill_port() {
  local port=$1
  # 必须 `|| true` 屏蔽 lsof 空闲时报错，否则 set -e 直接退出
  local pids
  pids=$(lsof -ti:"$port" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "  释放端口 $port (PID: $(echo "$pids" | tr '\n' ' '))"
    kill $pids 2>/dev/null || true
    sleep 1
    kill -9 $pids 2>/dev/null || true
  fi
}

# 启动一个服务：pnpm --filter 跑该包的 dev（正确解析 workspace 上下文）
# 轮询等待端口就绪后，记录真正监听端口的进程 PID（tsx watch / vite reload 会换子进程，
# 但端口始终权威；PID 文件只是辅助）。
start_service() {
  local name=$1 port=$2 pkg=$3 wait_secs=$4
  local pid_file="$PID_DIR/$name.pid"
  local log_file="$LOG_DIR/$name.log"
  echo "  启动 $name ..."
  (cd "$PROJECT_ROOT" && pnpm --filter "$pkg" dev) >"$log_file" 2>&1 &
  local i real_pid=""
  for i in $(seq 1 $((wait_secs * 2))); do
    real_pid=$(lsof -ti:"$port" 2>/dev/null | head -n1)
    [ -n "$real_pid" ] && break
    sleep 0.5
  done
  if [ -n "$real_pid" ]; then
    echo "$real_pid" >"$pid_file"
    echo "  ✓ $name 已启动 (PID: $real_pid, http://localhost:$port, 日志: $log_file)"
  else
    echo "  ✗ $name 启动失败（端口 $port 在 ${wait_secs}s 内未监听），查看日志: $log_file"
    return 1
  fi
}

echo "🔧 markdown2tableView 启动中..."
echo ""

command -v pnpm >/dev/null 2>&1 || { echo "错误: pnpm 未安装"; exit 1; }

kill_port "$SERVER_PORT"
kill_port "$WEB_PORT"

# server 走 tsx watch + sqlite，给足时间；web（vite）较快
start_service "server" "$SERVER_PORT" "server" 30
start_service "web"    "$WEB_PORT"    "web"    30

echo ""
echo "✅ 已启动!"
echo ""
echo "📊 服务:"
echo "  - web:    http://localhost:$WEB_PORT"
echo "  - server: http://localhost:$SERVER_PORT  (API /api)"
echo ""
echo "  💡 大数据集导入可加大 JSON 限制: JSON_BODY_LIMIT=50mb ./scripts/start.sh"
echo "🛑 停止: pnpm stop   📋 状态: pnpm status   📜 日志: pnpm log"