// markdown 管道表格解析 + 列类型自动推断

export type ColumnType = 'text' | 'integer' | 'number' | 'percentage';

export interface Column {
  key: string; // 字段 key（去重后的稳定标识）
  title: string; // 显示名（原始表头文本）
  type: ColumnType;
  thousands: boolean; // 千分位显示开关（数据集级）
}

export interface ParsedTable {
  columns: Column[];
  rows: Record<string, string>[]; // 每行 {colKey: 原始字符串值}，空值为 ''
  rowCount: number;
}

const INT_RE = /^-?\d+$/;
const NUM_RE = /^-?\d+(\.\d+)?$/;
const PCT_RE = /^-?\d+(\.\d+)?%$/;

// 常见空值占位符 → 归一化为空值，避免单个 NULL 把整数字列误判成 text
const EMPTY_TOKENS = new Set([
  'null', 'NULL', 'na', 'NA', 'n/a', 'N/A', 'nan', 'NaN', 'undefined', 'none', 'None', 'nil', 'NIL',
]);
function normalizeEmpty(v: string): string {
  return EMPTY_TOKENS.has(v) ? '' : v;
}

// 列名提示「这是百分比列」：pct / ratio / percent / 率 / 直接含 %
const PCT_NAME_RE = /(pct|ratio|percent|%|率)/i;

/**
 * 推断一列类型：统一口径 = 先剥离尾随 % 再判定，避免「带%/不带% 混写」塌陷成 text。
 * - 任一非空值（去 % 后）非数字 → text
 * - 全为整数且无 % → integer
 * - 任意值带 %（或列名提示百分比），且去 % 后全是数字 → percentage
 * - 其余全数字 → number
 */
export function inferType(values: string[], titleHint?: string): ColumnType {
  let nonEmpty = 0;
  let allInt = true;
  let anyPct = false; // 是否有「原始带 %」的值
  for (const raw of values) {
    const v = (raw ?? '').trim();
    if (v === '') continue;
    nonEmpty++;
    if (PCT_RE.test(v)) anyPct = true; // 记录原始带 %
    const stripped = v.replace(/%$/, '');
    if (!NUM_RE.test(stripped)) {
      return 'text'; // 去 % 后仍非数字 → 文本
    }
    if (!INT_RE.test(stripped)) allInt = false;
  }
  if (nonEmpty === 0) return 'text';
  // 能走到这里说明去 % 后全是数字
  // 全是整数、且没有 % 沾染、列名也不像百分比 → integer
  if (allInt && !anyPct && !PCT_NAME_RE.test(titleHint ?? '')) return 'integer';
  // 带过 %（哪怕混写）或列名提示百分比 → percentage
  if (anyPct || PCT_NAME_RE.test(titleHint ?? '')) return 'percentage';
  return 'number';
}

/** 把百分比值归一化为纯数字（剥离尾随 %），仅对 percentage 列使用 */
function normalizePercent(v: string): string {
  return v.replace(/%\s*$/, '');
}

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|');
}

// 分隔行（如 `| --- |`、`| :-: |`、`| - |`、`| ==== |`）。
// 每段 = 可选冒号 + 至少 1 个 `-=:` + 可选冒号；段间用 `|` 分隔；整行只含这些字符与空白。
const SEP_RE = /^\s*\|?\s*:?[-=:]\s*[-=:\s]*:?\s*(\|\s*:?[-=:]?\s*[-=:\s]*:?\s*)*\|?\s*$/;
/** 该行是否为 markdown 表格分隔行（含对齐标记） */
function isSeparatorRow(line: string): boolean {
  // 必须至少出现一个 `-` 或 `=`，避免把纯空白 / 纯 `|` 误判为分隔行
  return SEP_RE.test(line) && /[-=]/.test(line);
}

/** 列名 → 稳定唯一 key：空白转下划线，去重加序号 */
function makeUniqueKeys(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    let base =
      n
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^\w一-龥]/g, '_')
        .replace(/^_+|_+$/g, '') || 'col';
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count}`;
  });
}

export function parseMarkdownTable(md: string): ParsedTable {
  // 遍历所有以 `|` 开头的行，剔除其中的分隔行（不再只跳第 2 行）。
  // 分隔行出现在任何位置（含数据行之间）都不会污染数据。
  const lines = md
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'))
    .filter((l) => !isSeparatorRow(l));

  if (lines.length < 1) {
    throw new Error('未识别到 markdown 表格（需至少一行以 | 开头）');
  }

  const headerCells = splitRow(lines[0]);
  const dataLines = lines.slice(1);

  const keys = makeUniqueKeys(headerCells.map((c) => c.trim()));
  const columns: Column[] = keys.map((k, i) => ({
    key: k,
    title: headerCells[i].trim() || k,
    type: 'text',
    thousands: false,
  }));

  const rows: Record<string, string>[] = [];
  for (const line of dataLines) {
    const cells = splitRow(line);
    // 全空行跳过
    if (cells.every((c) => c.trim() === '')) continue;
    const row: Record<string, string> = {};
    keys.forEach((k, idx) => {
      row[k] = normalizeEmpty((cells[idx] ?? '').trim());
    });
    rows.push(row);
  }

  // 类型推断（用列名做百分比提示）
  columns.forEach((col) => {
    col.type = inferType(rows.map((r) => r[col.key]), col.title);
  });

  // 百分比列归一化：剥离尾随 %，只存数字。渲染层统一加 %，避免 50%%。
  if (columns.some((c) => c.type === 'percentage')) {
    for (const row of rows) {
      for (const col of columns) {
        if (col.type !== 'percentage') continue;
        const v = row[col.key];
        if (v) row[col.key] = normalizePercent(v);
      }
    }
  }

  return { columns, rows, rowCount: rows.length };
}
