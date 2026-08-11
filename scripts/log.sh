#!/bin/bash
# markdown2tableView 日志查看脚本（实时 tail，Ctrl+C 退出）
# 用法：./scripts/log.sh        # server + web 一起看
#       ./scripts/log.sh server # 只看后端
#       ./scripts/log.sh web    # 只看前端
#       ./scripts/log.sh --once # 只打印最近 50 行后退出（不 follow）
#       或   pnpm log

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_DIR="$PROJECT_ROOT/logs"
mkdir -p "$LOG_DIR"

which="$1"
if [ "$which" = "--once" ]; then
  echo "📜 最近日志（--once, 各 50 行）："
  for f in server web; do
    echo "---- $f ----"
    if [ -f "$LOG_DIR/$f.log" ]; then tail -n 50 "$LOG_DIR/$f.log"; else echo "（尚无日志）"; fi
  done
  exit 0
elif [ "$which" = "server" ] || [ "$which" = "web" ]; then
  file="$LOG_DIR/$which.log"
  [ -f "$file" ] || { echo "尚无日志文件: $file（先 pnpm start）"; exit 0; }
  echo "📜 实时日志：$which（Ctrl+C 退出）"
  exec tail -F "$file"
elif [ -z "$which" ]; then
  files=()
  for f in "$LOG_DIR/server.log" "$LOG_DIR/web.log"; do
    [ -f "$f" ] && files+=("$f")
  done
  [ ${#files[@]} -eq 0 ] && { echo "尚无日志文件（先 pnpm start）"; exit 0; }
  echo "📜 实时日志：server + web（Ctrl+C 退出）"
  exec tail -F "${files[@]}"
else
  echo "用法: ./scripts/log.sh [server|web|--once]"
  exit 1
fi