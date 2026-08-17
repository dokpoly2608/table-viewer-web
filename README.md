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
1. 左侧「新建数据集」→ 粘贴表格数据 → 「解析并保存」。支持自动识别：**markdown 管道表 / CSV / TSV(Tab) / 空格对齐表 / JSON 数组**。
2. 点击数据集载入，右侧表格按列类型渲染（数字右对齐、千分位、百分比）。
3. 工具栏：
   - **重命名**：数据集标题和已保存视图均可独立重命名。
   - **替换数据**：数据集标题区「替换数据」可原地替换数据，**保留 id、视图与列类型**（无需删了重建）。
   - **列设置**：拖表头边界改列宽、列类型手改、千分位开关、列显隐。
   - **排序**：支持多个字段、独立升降序和优先级调整；也可点表头排序。
   - **筛选**：多条件 AND，可与固定值比较，也可比较两个字段（如字段 A 等于字段 B）。
   - **变换**：支持字段关系结果映射、JS 映射、显式映射和合并聚合（GROUP BY）。
   - **视图**：把当前「排序+筛选+列宽+显隐+变换」存为命名视图，可多份切换/更新/删除。
   - **全局视图**：「存为」时选择「全局」，视图配置即可跨数据集套用（下拉分组中带「匹配 N/M 列」提示）。模板式：应用=载入配置，不自动写回；套用前若引用列全部不存在会弹确认，部分匹配会提示生效比例。视图按列名（列 key）匹配，同表头的数据集效果完全一致。

选择数据集和已保存视图后，浏览器地址会自动变为 `?dataset=<数据集ID>&view=<视图ID>`（全局视图为 `&gview=<全局视图ID>`，二者互斥）。可点击“复制链接”分享；直接打开该地址或刷新页面，会自动恢复对应的数据集与视图。

## 列类型自动推断
`integer` / `number` / `percentage` / `text`；空值占位符（`NULL`/`null`/`N/A`/`NaN`/`undefined` 等）自动归一化为空值，避免单个脏值把整列误判成文本。
- **百分比**：列名含 `pct`/`ratio`/`percent`/`率`/`%`，或任一值带 `%`（哪怕与裸数字混写），即判为 `percentage`；存储时剥离 `%` 只存数字，渲染统一加 `%`。
- 多格式输入（CSV/TSV/JSON/空格对齐）与管道表共用同一套类型推断与清洗。

## 多格式输入
粘贴时自动识别格式（按候选逐个尝试，首个成功者胜出）：
- **markdown 管道表**：`| a | b |`，健壮识别分隔行（含 `:-:` / 单短横 / `=`）。
- **CSV**：逗号分隔，正确处理引号包裹 `"a,b"` 与转义 `""`。
- **TSV / Excel·网页复制**：Tab 制表符分隔。
- **空格对齐表**：多空格对齐、列数稳定。
- **JSON 数组**：对象数组（key 当表头，嵌套对象/数组扁平化为字符串）/ 原始值数组（单列 `value`）。
- 都不匹配时报错并列出已尝试的格式。

## 列变换（map + GROUP BY）
- **JS 函数（主）**：如 `v.split(' ')[0]` 取首词；入参 `v`=当前值、`row`=整行；编译/运行抛错自动回退原值。
- **显式映射表（辅）**：`Win32=Windows, Windows=Windows`，优先于函数，用于个别值微调。
- **合并聚合**：按变换后的值分组；数字列 `sum`（可改 `avg`/`max`/`min`/`count`），百分比列默认 `avg`，非数字列取首值。

## 数据存储
sqlite：`server/data/app.db`（已 gitignore）
- `datasets`：原始 markdown + 解析后的 `columns`（含类型/千分位）+ `rows`。
- `views`：绑定数据集的命名视图（`config` = 排序/筛选/列宽/显隐/变换）。
- `global_views`：全局视图（跨数据集模板，同一份 `config` 结构，不绑定数据集）。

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
