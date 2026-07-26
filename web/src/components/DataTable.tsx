import { useMemo, useState } from 'react';
import { Table, Button, Space } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Resizable } from 'react-resizable';
import { SettingOutlined, FilterOutlined } from '@ant-design/icons';
import { api } from '../api';
import type { Column, Dataset, FilterCond } from '../types';
import { applyFilters, isNumeric } from '../utils';
import ColumnSettings from './ColumnSettings';
import FilterBuilder from './FilterBuilder';

function renderCell(value: string, col: Column) {
  if (value === '' || value == null) return <span style={{ color: '#bbb' }}>-</span>;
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

function ResizableTitle(props: any) {
  const { onResize, width, ...rest } = props;
  if (!width) return <th {...rest} />;
  return (
    <Resizable
      width={width}
      height={0}
      handle={<span className="react-resizable-handle" onClick={(e) => e.stopPropagation()} />}
      onResize={onResize}
      draggableOpts={{ enableUserSelectHack: false }}
    >
      <th {...rest} />
    </Resizable>
  );
}

export default function DataTable({
  dataset,
  onUpdated,
}: {
  dataset: Dataset;
  onUpdated: (d: Dataset) => void;
}) {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = useState<FilterCond[]>([]);
  const [settingOpen, setSettingOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const onResize = (key: string) => (_e: unknown, { size }: { size: { width: number } }) => {
    setWidths((w) => ({ ...w, [key]: Math.round(size.width) }));
  };

  const visibleColumns = dataset.columns.filter((c) => !hidden[c.key]);
  const filteredRows = useMemo(
    () => applyFilters(dataset.rows, filters, dataset.columns),
    [dataset, filters],
  );

  const columns: ColumnsType<Record<string, string>> = visibleColumns.map((col) => {
    const w = widths[col.key] ?? 140;
    return {
      title: col.title,
      dataIndex: col.key,
      key: col.key,
      width: w,
      align: isNumeric(col) ? 'right' : 'left',
      ellipsis: true,
      render: (v: string) => renderCell(v, col),
      onHeaderCell: () => ({ width: w, onResize: onResize(col.key) }) as any,
    };
  });

  const handleColumnsChange = async (next: Column[]) => {
    const updated = await api.updateDataset(dataset.id, { columns: next });
    onUpdated(updated);
  };

  return (
    <>
      <Space style={{ marginBottom: 8 }}>
        <Button icon={<SettingOutlined />} onClick={() => setSettingOpen(true)}>
          列设置
        </Button>
        <Button
          icon={<FilterOutlined />}
          type={filters.length ? 'primary' : 'default'}
          onClick={() => setFilterOpen((o) => !o)}
        >
          筛选{filters.length ? ` (${filters.length})` : ''}
        </Button>
        <span style={{ color: '#888' }}>
          {filters.length ? `${filteredRows.length} / ${dataset.rows.length} 行` : ''}
        </span>
      </Space>

      {filterOpen && (
        <FilterBuilder columns={dataset.columns} filters={filters} onChange={setFilters} />
      )}

      <Table<Record<string, string>>
        components={{ header: { cell: ResizableTitle } }}
        rowKey={(_, i) => String(i)}
        columns={columns}
        dataSource={filteredRows}
        size="small"
        bordered
        scroll={{ x: 'max-content', y: 'calc(100vh - 240px)' }}
        pagination={false}
      />
      <ColumnSettings
        open={settingOpen}
        columns={dataset.columns}
        visibility={hidden}
        onClose={() => setSettingOpen(false)}
        onColumnsChange={handleColumnsChange}
        onVisibilityChange={setHidden}
      />
    </>
  );
}
