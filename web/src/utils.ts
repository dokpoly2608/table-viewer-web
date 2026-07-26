import type { Column, FilterCond } from './types';

export function isNumeric(col: Column): boolean {
  return col.type === 'integer' || col.type === 'number' || col.type === 'percentage';
}

/** 单条条件匹配（按列类型） */
export function matchFilter(
  row: Record<string, string>,
  cond: FilterCond,
  col: Column,
): boolean {
  const raw = row[col.key] ?? '';

  // 空值条件（非 notEq）视为未设置，跳过
  if (cond.value === '' && cond.op !== 'notEq') return true;

  if (isNumeric(col)) {
    const n = raw === '' ? NaN : Number(String(raw).replace(/%$/, ''));
    const v = Number(cond.value);
    const v2 = cond.value2 !== undefined && cond.value2 !== '' ? Number(cond.value2) : NaN;
    switch (cond.op) {
      case 'eq': return n === v;
      case 'gt': return n > v;
      case 'gte': return n >= v;
      case 'lt': return n < v;
      case 'lte': return n <= v;
      case 'between': return !Number.isNaN(n) && n >= v && n <= v2;
      default: return true;
    }
  }
  const s = raw.toLowerCase();
  const val = String(cond.value).toLowerCase();
  switch (cond.op) {
    case 'contains': return s.includes(val);
    case 'eq': return raw === cond.value;
    case 'notEq': return raw !== cond.value;
    case 'startsWith': return raw.startsWith(cond.value);
    default: return true;
  }
}

/** 多条件 AND 过滤 */
export function applyFilters(
  rows: Record<string, string>[],
  filters: FilterCond[],
  columns: Column[],
): Record<string, string>[] {
  if (!filters.length) return rows;
  const colMap = new Map(columns.map((c) => [c.key, c]));
  return rows.filter((row) =>
    filters.every((f) => {
      const col = colMap.get(f.columnKey);
      if (!col) return true;
      return matchFilter(row, f, col);
    }),
  );
}
