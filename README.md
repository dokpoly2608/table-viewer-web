# Markdown 表格查看器 (markdown2tableView)

把粘贴进来的 markdown 管道表格（`| col | col |`）解析成可交互数据表，支持**排序 / 筛选 / 列宽自定义 / 列变换(map)+合并聚合**，并能保存输入与多份「视图配置」。

## 技术栈
- 前端：React 18 + Vite + TypeScript + Ant Design 5 + react-resizable
- 后端：Koa 2 + TypeScript + better-sqlite3
- 包管理：pnpm + workspace

## 安装与启动
```bash
pnpm install
pnpm dev
```
- 前端：http://localhost:5173
- 后端：http://localhost:4000（API 前缀 `/api`）

> Node 版本要求 20+（项目用 volta pin node@20）。若 better-sqlite3 报 `NODE_MODULE_VERSION` 不匹配，是 pnpm 被绑到 node18 所致，运行 `volta install pnpm@10.24.0` 重绑到 node20 即可。

## 使用
1. 左侧「新建数据集」→ 粘贴 markdown 表格 → 「解析并保存」。
2. 点击数据集载入，右侧表格按列类型渲染（数字右对齐、千分位、百分比）。
3. 工具栏：
   - **列设置**：拖表头边界改列宽、列类型手改、千分位开关、列显隐。
   - **筛选**：多条件 AND（文本：包含/等于/不等于/开头；数值：=>/>=/</<=/介于）。
   - **变换**：对某列做 JS 映射 + 合并聚合（GROUP BY）。
   - **点表头排序**（按列类型正确比较，避免 `100 < 20` 的字符串坑）。
   - **视图**：把当前「排序+筛选+列宽+显隐+变换」存为命名视图，可多份切换/更新/删除。

## 列类型自动推断
`integer` / `number` / `percentage` / `text`；空值占位符（`NULL`/`null`/`N/A`/`NaN`/`undefined` 等）自动归一化为空值，避免单个脏值把整列误判成文本。

## 列变换（map + GROUP BY）
- **JS 函数（主）**：如 `v.split(' ')[0]` 取首词；入参 `v`=当前值、`row`=整行；编译/运行抛错自动回退原值。
- **显式映射表（辅）**：`Win32=Windows, Windows=Windows`，优先于函数，用于个别值微调。
- **合并聚合**：按变换后的值分组；数字列 `sum`（可改 `avg`/`max`/`min`/`count`），百分比列默认 `avg`，非数字列取首值。

## 数据存储
sqlite：`server/data/app.db`（已 gitignore）
- `datasets`：原始 markdown + 解析后的 `columns`（含类型/千分位）+ `rows`。
- `views`：绑定数据集的命名视图（`config` = 排序/筛选/列宽/显隐/变换）。

后端默认接受最大 `25mb` 的 JSON 请求，可通过环境变量 `JSON_BODY_LIMIT` 调整，例如：
```bash
JSON_BODY_LIMIT=50mb pnpm dev
```

> 列类型 / 千分位 = **数据集级**（随数据集持久化）；排序 / 筛选 / 列宽 / 显隐 / 变换 = **视图级**（随视图保存）。

## 目录
```
server/  koa + ts + sqlite 后端
web/     vite + react + antd 前端
tmp/inputs/  示例 markdown
```
