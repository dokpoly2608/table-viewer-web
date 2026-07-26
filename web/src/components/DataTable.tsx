import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Column, Dataset } from '../types';

const NUMERIC: Column['type'][] = ['integer', 'number', 'percentage'];

/** 单元格渲染：按列类型 + 千分位 */
function renderCell(value: string, col: Column) {
  if (value === '' || value == null) {
    return <span style={{ color: '#bbb' }}>-</span>;
  }
  if (col.type === 'integer' || col.type === 'number') {
    if (col.thousands) {
      const n = Number(value);
      if (!Number.isNaN(n)) return n.toLocaleString('en-US');
    }
    return value;
  }
  if (col.type === 'percentage') return value + '%';
  return value;
}

export default function DataTable({ dataset }: { dataset: Dataset }) {
  const columns: ColumnsType<Record<string, string>> = dataset.columns.map((col) => ({
    title: col.title,
    dataIndex: col.key,
    key: col.key,
    width: 140,
    align: NUMERIC.includes(col.type) ? 'right' : 'left',
    ellipsis: true,
    render: (v: string) => renderCell(v, col),
    // 阶段3：基础渲染。排序/筛选/列宽拖拽 在阶段4/5 接入。
  }));

  return (
    <Table<Record<string, string>>
      rowKey={(_, i) => String(i)}
      columns={columns}
      dataSource={dataset.rows}
      size="small"
      bordered
      scroll={{ x: 'max-content', y: 'calc(100vh - 200px)' }}
      pagination={false}
    />
  );
}
