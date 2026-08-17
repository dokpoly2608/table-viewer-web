// 前端共享类型（与后端 JSON 结构对齐）

export type ColumnType = 'text' | 'integer' | 'number' | 'percentage';

export interface Column {
  key: string;
  title: string;
  type: ColumnType;
  thousands: boolean; // 千分位显示（数据集级）
}

export interface Dataset {
  id: number;
  name: string;
  raw_markdown?: string;
  columns: Column[];
  rows: Record<string, string>[];
  row_count: number;
  created_at: string;
  updated_at: string;
}

export interface DatasetListItem {
  id: number;
  name: string;
  row_count: number;
  created_at: string;
  updated_at: string;
}

// —— 视图配置（view.config）——
export interface Sorter {
  columnKey: string;
  order: 'ascend' | 'descend';
}
export interface FilterCond {
  columnKey: string;
  op: string; // 文本: contains/eq/notEq/startsWith ；数值: eq/gt/gte/lt/lte/between
  value: string;
  value2?: string; // between 时第二个值
  valueMode?: 'literal' | 'column';
  valueColumnKey?: string;
}
export interface FieldRelationTransform {
  enabled: boolean;
  leftColumnKey?: string;
  op?: 'eq' | 'notEq' | 'gt' | 'gte' | 'lt' | 'lte';
  rightColumnKey?: string;
  trueValue?: string;
  falseValue?: string;
}
export interface TransformConfig {
  enabled: boolean;
  sourceColumn?: string;
  fn?: string; // JS 表达式，入参 v / row
  mapping?: Record<string, string>;
  relation?: FieldRelationTransform;
  groupBy?: boolean;
  aggregations?: Record<string, string>; // sum/avg/max/min/count/first
}
export interface ViewConfig {
  sorters?: Sorter[];
  filters?: FilterCond[];
  columnWidths?: Record<string, number>;
  columnVisibility?: Record<string, boolean>;
  transform?: TransformConfig;
}

export interface View {
  id: number;
  dataset_id: number;
  name: string;
  config: ViewConfig;
  created_at: string;
  updated_at: string;
}
export interface ViewListItem {
  id: number;
  dataset_id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

// —— 全局视图（跨数据集模板）——
export interface GlobalView {
  id: number;
  name: string;
  config: ViewConfig;
  created_at: string;
  updated_at: string;
}
