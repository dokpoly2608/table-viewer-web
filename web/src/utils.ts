import type { Column, FilterCond, Sorter, TransformConfig, ViewConfig } from './types';

export function isNumeric(col: Column): boolean {
  return col.type === 'integer' || col.type === 'number' || col.type === 'percentage';
}

/* ============ 视图配置 ↔ 当前列 匹配度（全局视图提示与应用前校验共用） ============ */

/** 提取视图配置引用到的全部列 key（排序/筛选/变换/列宽/显隐） */
export function extractReferencedKeys(config: ViewConfig): Set<string> {
  const keys = new Set<string>();
  for (const s of config.sorters ?? []) keys.add(s.columnKey);
  for (const f of config.filters ?? []) {
    keys.add(f.columnKey);
    if (f.valueMode === 'column' && f.valueColumnKey) keys.add(f.valueColumnKey);
  }
  const t = config.transform;
  if (t?.sourceColumn) keys.add(t.sourceColumn);
  const rel = t?.relation;
  if (rel?.enabled) {
    if (rel.leftColumnKey) keys.add(rel.leftColumnKey);
    if (rel.rightColumnKey) keys.add(rel.rightColumnKey);
  }
  for (const k of Object.keys(t?.aggregations ?? {})) keys.add(k);
  for (const k of Object.keys(config.columnWidths ?? {})) keys.add(k);
  for (const k of Object.keys(config.columnVisibility ?? {})) keys.add(k);
  return keys;
}

/** 配置引用列与当前数据集列的匹配情况（matched/total） */
export function matchColumns(
  config: ViewConfig,
  columns: Column[],
): { matched: number; total: number } {
  const current = new Set(columns.map((c) => c.key));
  const refs = extractReferencedKeys(config);
  let matched = 0;
  for (const k of refs) if (current.has(k)) matched++;
  return { matched, total: refs.size };
}

/* ============ 筛选 ============ */

export function matchFilter(
  row: Record<string, string>,
  cond: FilterCond,
  col: Column,
): boolean {
  const raw = row[col.key] ?? '';
  const compareValue = cond.valueMode === 'column'
    ? row[cond.valueColumnKey ?? ''] ?? ''
    : cond.value;
  if (cond.valueMode !== 'column' && compareValue === '' && cond.op !== 'notEq') return true;

  if (isNumeric(col)) {
    const n = raw === '' ? NaN : Number(String(raw).replace(/%$/, ''));
    const v = compareValue === '' ? NaN : Number(String(compareValue).replace(/%$/, ''));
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
  const val = String(compareValue).toLowerCase();
  switch (cond.op) {
    case 'contains': return s.includes(val);
    case 'eq': return raw === compareValue;
    case 'notEq': return raw !== compareValue;
    case 'startsWith': return raw.startsWith(compareValue);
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

/* ============ 排序（按列类型正确比较） ============ */

export function applySorters(
  rows: Record<string, string>[],
  sorters: Sorter[],
  columns: Column[],
): Record<string, string>[] {
  const colMap = new Map(columns.map((c) => [c.key, c]));
  const active = sorters.filter((s) => s.order && colMap.has(s.columnKey));
  if (!active.length) return rows;
  const dir = (order: string) => (order === 'ascend' ? 1 : -1);
  return [...rows].sort((a, b) => {
    for (const s of active) {
      const col = colMap.get(s.columnKey)!;
      const av = a[s.columnKey] ?? '';
      const bv = b[s.columnKey] ?? '';
      let cmp = 0;
      if (isNumeric(col)) {
        const an = av === '' ? -Infinity : Number(String(av).replace(/%$/, ''));
        const bn = bv === '' ? -Infinity : Number(String(bv).replace(/%$/, ''));
        cmp = an - bn;
      } else {
        cmp = av.localeCompare(bv, 'zh');
      }
      if (cmp !== 0) return cmp * dir(s.order);
    }
    return 0;
  });
}

/* ============ 列变换 + 合并聚合 ============ */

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
  const relation = transform.relation;
  if (
    relation?.enabled &&
    relation.leftColumnKey &&
    relation.rightColumnKey &&
    relation.op
  ) {
    const left = row[relation.leftColumnKey] ?? '';
    const right = row[relation.rightColumnKey] ?? '';
    const leftNumber = Number(String(left).replace(/%$/, ''));
    const rightNumber = Number(String(right).replace(/%$/, ''));
    const numeric = left !== '' && right !== '' && !Number.isNaN(leftNumber) && !Number.isNaN(rightNumber);
    const compare = numeric
      ? Math.sign(leftNumber - rightNumber)
      : left.localeCompare(right, 'zh');
    const matched = relation.op === 'eq'
      ? compare === 0
      : relation.op === 'notEq'
        ? compare !== 0
        : relation.op === 'gt'
          ? compare > 0
          : relation.op === 'gte'
            ? compare >= 0
            : relation.op === 'lt'
              ? compare < 0
              : compare <= 0;
    v = matched ? relation.trueValue ?? '' : relation.falseValue ?? '';
  }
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

export function applyTransform(
  rows: Record<string, string>[],
  columns: Column[],
  transform: TransformConfig | undefined,
): Record<string, string>[] {
  if (!transform || !transform.enabled || !transform.sourceColumn) return rows;
  const src = transform.sourceColumn;
  if (!columns.some((c) => c.key === src)) return rows;

  const fn = transform.fn ? compileFn(transform.fn) : null;

  const mapped = rows.map((r) => ({ ...r, [src]: applyMap(r[src] ?? '', r, transform, fn) }));
  if (!transform.groupBy) return mapped;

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
