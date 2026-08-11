#!/bin/bash
# markdown2tableView 状态检查脚本
# 端口监听为权威信号（tsx watch reload 会换子进程），PID 文件仅作交叉参考。
# 用法：./scripts/status.sh   或   pnpm status

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_DIR="$PROJECT_ROOT/.pids"

SERVER_PORT=${SERVER_PORT:-4000}
WEB_PORT=${WEB_PORT:-5173}

check() {
  local name=$1 port=$2
  local pid_file="$PID_DIR/$name.pid"
  local file_pid="" actual_pid=""
  [ -f "$pid_file" ] && file_pid=$(cat "$pid_file" 2>/dev/null)

  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    actual_pid=$(lsof -ti:"$port" 2>/dev/null | head -n1)
    if [ -n "$file_pid" ] && [ "$file_pid" = "$actual_pid" ]; then
      echo "  ✅ $name: 运行中 (PID: $actual_pid)  :$port"
    else
      echo "  ✅ $name: 运行中 (PID: $actual_pid)  :$port   [PID 文件: ${file_pid:-无}, 可能已 reload]"
    fi
  else
    if [ -n "$file_pid" ] && ps -p "$file_pid" >/dev/null 2>&1; then
      echo "  ⚠ $name: 进程在但未监听 :$port (PID: $file_pid, 启动中?)"
    elif [ -n "$file_pid" ]; then
      echo "  ❌ $name: 已停止  :$port   (PID 文件残留, ./scripts/stop.sh 清理)"
    else
      echo "  ⬚ $name: 未运行  :$port"
    fi
  fi
}

echo "📊 markdown2tableView 服务状态:"
echo ""
check "server" "$SERVER_PORT"
check "web"    "$WEB_PORT"
echo ""
echo "端口监听:"
for p in "$SERVER_PORT" "$WEB_PORT"; do
  if lsof -nP -iTCP:"$p" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "  :$p  监听中"
  else
    echo "  :$p  空闲"
  fi
done