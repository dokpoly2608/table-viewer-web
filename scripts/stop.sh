#!/bin/bash
# markdown2tableView 停止脚本
# 先按 PID 文件停，再按端口兜底（tsx watch reload 会换子进程，端口兜底确保无残留）。
# 用法：./scripts/stop.sh [server|web ...]   (不带参数 = 停全部)
#       或   pnpm stop

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_DIR="$PROJECT_ROOT/.pids"

SERVER_PORT=${SERVER_PORT:-4000}
WEB_PORT=${WEB_PORT:-5173}

# 停止单个服务：PID 文件 + 端口兜底（TERM → 等 → KILL）
stop_service() {
  local name=$1 port=$2
  local pid_file="$PID_DIR/$name.pid"
  local killed=0

  # 1) 按 PID 文件
  if [ -f "$pid_file" ]; then
    local pid
    pid=$(cat "$pid_file" 2>/dev/null)
    if [ -n "$pid" ] && ps -p "$pid" >/dev/null 2>&1; then
      echo "  停止 $name (PID: $pid)"
      kill "$pid" 2>/dev/null || true
      killed=1
    fi
    rm -f "$pid_file"
  fi

  # 2) 端口兜底（PID 文件失效 / reload 换了子进程 / 残留子进程）
  local pids
  pids=$(lsof -ti:"$port" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "  兜底清理 $name 端口 $port (PID: $(echo "$pids" | tr '\n' ' '))"
    kill $pids 2>/dev/null || true
    killed=1
  fi

  # 等 1s 后强杀残留
  if [ "$killed" -eq 1 ]; then
    sleep 1
    pids=$(lsof -ti:"$port" 2>/dev/null || true)
    [ -n "$pids" ] && kill -9 $pids 2>/dev/null || true
  fi
}

# 选择要停的服务（默认全部）
targets=()
if [ $# -gt 0 ]; then
  targets=("$@")
else
  targets=("server" "web")
fi

echo "🛑 停止服务..."
for name in "${targets[@]}"; do
  case "$name" in
    server) stop_service "server" "$SERVER_PORT" ;;
    web)    stop_service "web"    "$WEB_PORT"    ;;
    *) echo "  未知服务: $name（可选: server | web）" ;;
  esac
done
echo "✅ 完成"