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

/**
 * 通用建表：header 列名 + 若干数据行（每行 string[]）→ ParsedTable。
 * 负责 key 去重、列对齐（不足补空、多余截断）、空值归一化、类型推断、百分比归一化。
 * 所有格式解析器最终都走这里，口径一致。
 */
function buildTable(header: string[], dataRows: string[][]): ParsedTable {
  const cleanedHeader = header.map((c) => (c ?? '').trim());
  const keys = makeUniqueKeys(cleanedHeader);
  const columns: Column[] = keys.map((k, i) => ({
    key: k,
    title: cleanedHeader[i] || k,
    type: 'text',
    thousands: false,
  }));

  const rows: Record<string, string>[] = [];
  for (const cells of dataRows) {
    // 全空行跳过
    if (cells.every((c) => (c ?? '').trim() === '')) continue;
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

// ============ 各格式解析器 ============

/** markdown 管道表：`| a | b |` 行（剔除分隔行） */
function parsePipeTable(text: string): ParsedTable {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'))
    .filter((l) => !isSeparatorRow(l));
  if (lines.length < 1) throw new Error('pipe');

  const splitPipe = (line: string): string[] => {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    return s.split('|');
  };
  const header = splitPipe(lines[0]);
  const dataLines = lines.slice(1).map(splitPipe);
  return buildTable(header, dataLines);
}

/** CSV：处理引号包裹 `"a,b"`、转义 `""`、CRLF */
function parseCSVTable(text: string, delimiter: string): ParsedTable {
  const rows = csvParse(text, delimiter);
  if (rows.length < 1) throw new Error('csv');
  const [header, ...rest] = rows;
  return buildTable(header, rest);
}

// 状态机 CSV 解析（支持引号、转义、换行嵌入引号内）
function csvParse(text: string, delimiter: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const d = delimiter;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === d) {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        out.push(row);
        row = [];
        field = '';
      } else if (ch === '\r') {
        // 忽略，留给 \n 处理
      } else {
        field += ch;
      }
    }
  }
  // 末尾收尾
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    out.push(row);
  }
  // 去掉完全空行
  return out.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

/** 空格对齐表：按连续多空格切列，要求列数稳定（≥2 列、≥2 行） */
function parseSpaceAlignedTable(text: string): ParsedTable {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/g, ''))
    .filter((l) => l.trim() !== '');
  const splitRows = lines.map((l) => l.trim().split(/[ \t]{2,}/));
  // 列数需稳定（所有行列数一致）且 ≥2，行数 ≥2
  const firstCols = splitRows[0]?.length ?? 0;
  const stable = splitRows.every((r) => r.length === firstCols);
  if (splitRows.length < 2 || !stable || firstCols < 2) {
    throw new Error('space');
  }
  const [header, ...rest] = splitRows;
  return buildTable(header, rest);
}

/** JSON 数组：对象数组（key 当表头）/ 原始值数组（单列 value） */
function parseJSONTable(text: string): ParsedTable {
  let data: unknown;
  try {
    data = JSON.parse(text.trim());
  } catch {
    throw new Error('json');
  }
  if (!Array.isArray(data) || data.length === 0) throw new Error('json');

  // 原始值数组 → 单列 value
  if (data.every((v) => v === null || typeof v !== 'object')) {
    const rows = data.map((v) => [v == null ? '' : String(v)]);
    return buildTable(['value'], rows);
  }

  // 对象数组：收集所有 key 作表头，值扁平化为字符串
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const item of data) {
    if (item && typeof item === 'object') {
      for (const k of Object.keys(item as Record<string, unknown>)) {
        if (!seen.has(k)) {
          seen.add(k);
          keys.push(k);
        }
      }
    }
  }
  if (keys.length === 0) throw new Error('json');
  const rows = data.map((item) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return keys.map((k) => {
      const v = obj[k];
      if (v == null) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return String(v);
    });
  });
  return buildTable(keys, rows);
}

// ============ 格式识别 + 分发 ============

type Fmt = 'pipe' | 'json' | 'tsv' | 'csv' | 'space';

const FMT_LABEL: Record<Fmt, string> = {
  pipe: 'markdown 管道表',
  json: 'JSON 数组',
  tsv: 'TSV/Tab 制表',
  csv: 'CSV 逗号',
  space: '空格对齐表',
};

/** 按格式名分发到对应解析器；解析失败时抛出该格式名（短码）供上层判断 */
function parseByFormat(md: string, fmt: Fmt): ParsedTable {
  switch (fmt) {
    case 'pipe': return parsePipeTable(md);
    case 'json': return parseJSONTable(md);
    case 'tsv': return parseCSVTable(md, '\t');
    case 'csv': return parseCSVTable(md, ',');
    case 'space': return parseSpaceAlignedTable(md);
  }
}

/** 给出候选格式列表（按优先级），后续逐个尝试，第一个成功者胜出 */
function candidateFormats(text: string): Fmt[] {
  const trimmed = text.trim();
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim() !== '');
  const candidates: Fmt[] = [];

  // 管道表：≥2 行以 `|` 开头
  if (lines.filter((l) => l.trim().startsWith('|')).length >= 2) candidates.push('pipe');
  // JSON 数组：首字符是 `[`
  if (trimmed.startsWith('[')) candidates.push('json');
  // TSV：含 Tab
  if (trimmed.includes('\t')) candidates.push('tsv');
  // CSV：多行且每行都含逗号
  if (lines.length >= 2 && lines.every((l) => l.includes(','))) candidates.push('csv');
  // 空格对齐表：兜底
  candidates.push('space');

  return [...new Set(candidates)];
}

/**
 * 解析输入文本为表格。自动识别格式（管道表 / JSON / TSV / CSV / 空格对齐），
 * 统一清洗 + 类型推断 + 百分比归一化。函数名保留 parseMarkdownTable 兼容旧调用。
 * 按候选格式逐个尝试，第一个成功者胜出；全部失败则给出友好报错。
 */
export function parseMarkdownTable(md: string): ParsedTable {
  if (!md || !md.trim()) {
    throw new Error('内容为空');
  }
  const candidates = candidateFormats(md);
  let lastError = '';
  for (const fmt of candidates) {
    try {
      return parseByFormat(md, fmt);
    } catch (e) {
      lastError = (e as Error).message;
    }
  }
  throw new Error(
    `无法解析为表格（已尝试：${candidates.map((f) => FMT_LABEL[f]).join(' → ')}）。支持：markdown 管道表 / CSV / TSV / 空格对齐表 / JSON 数组`,
  );
}

