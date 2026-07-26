import type { Column, FilterCond, TransformConfig } from './types';

export function isNumeric(col: Column): boolean {
  return col.type === 'integer' || col.type === 'number' || col.type === 'percentage';
}

/* ============ 筛选 ============ */

export function matchFilter(
  row: Record<string, string>,
  cond: FilterCond,
  col: Column,
): boolean {
  const raw = row[col.key] ?? '';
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

/* ============ 列变换 + 合并聚合 ============ */

/** 编译用户 JS 表达式为 (v, row)=>string；编译/执行失败回退原值 */
export function compileFn(
  code: string,
): ((v: string, row: Record<string, string>) => string) | null {
  if (!code.trim()) return null;
  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function('v', 'row', `"use strict"; return (${code});`);
    return (v, row) => {
      try {
        const out = fn(v, row);
        return out == null ? v : String(out);
      } catch {
        return v;
      }
    };
  } catch {
    return null;
  }
}

function applyMap(
  value: string,
  row: Record<string, string>,
  transform: TransformConfig,
  fn: ReturnType<typeof compileFn>,
): string {
  let v = value;
  if (fn) v = fn(v, row);
  if (transform.mapping && v in transform.mapping) {
    v = transform.mapping[v];
  }
  return v;
}

function defaultAgg(col: Column): string {
  if (col.type === 'percentage') return 'avg';
  if (isNumeric(col)) return 'sum';
  return 'first';
}

function aggregateNum(values: number[], op: string): number {
  if (!values.length) return 0;
  switch (op) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'avg': return values.reduce((a, b) => a + b, 0) / values.length;
    case 'max': return Math.max(...values);
    case 'min': return Math.min(...values);
    case 'count': return values.length;
    default: return values.reduce((a, b) => a + b, 0);
  }
}

function formatAgg(n: number, op: string, col: Column): string {
  if (op === 'count') return String(n);
  if (col.type === 'integer') return String(Math.round(n));
  return String(Math.round(n * 100) / 100);
}

/** 应用列变换：map(fn+mapping) 覆盖源列值；可选 groupBy 聚合。columns 不变。 */
export function applyTransform(
  rows: Record<string, string>[],
  columns: Column[],
  transform: TransformConfig | undefined,
): Record<string, string>[] {
  if (!transform || !transform.enabled || !transform.sourceColumn) return rows;
  const src = transform.sourceColumn;
  if (!columns.some((c) => c.key === src)) return rows;

  const fn = transform.fn ? compileFn(transform.fn) : null;

  // 1) map：覆盖源列值
  const mapped = rows.map((r) => ({ ...r, [src]: applyMap(r[src] ?? '', r, transform, fn) }));
  if (!transform.groupBy) return mapped;

  // 2) groupBy：按源列(已 map)分组聚合
  const aggregations = transform.aggregations ?? {};
  const groups = new Map<string, Record<string, string>[]>();
  for (const r of mapped) {
    const key = r[src] ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  const out: Record<string, string>[] = [];
  for (const [key, groupRows] of groups) {
    const merged: Record<string, string> = {};
    for (const col of columns) {
      if (col.key === src) {
        merged[col.key] = key;
        continue;
      }
      const op = aggregations[col.key] ?? defaultAgg(col);
      if (isNumeric(col)) {
        const nums = groupRows
          .map((r) => r[col.key])
          .filter((v) => v !== '')
          .map((v) => Number(String(v).replace(/%$/, '')));
        merged[col.key] = formatAgg(aggregateNum(nums, op), op, col);
      } else if (op === 'count') {
        merged[col.key] = String(groupRows.length);
      } else {
        merged[col.key] = groupRows[0]?.[col.key] ?? '';
      }
    }
    out.push(merged);
  }
  return out;
}
