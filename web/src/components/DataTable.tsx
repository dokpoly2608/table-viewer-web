import { useMemo, useState } from 'react';
import { Table, Button, Space } from 'antd';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { Resizable } from 'react-resizable';
import {
  SettingOutlined,
  FilterOutlined,
  FunctionOutlined,
  SortAscendingOutlined,
} from '@ant-design/icons';
import { api } from '../api';
import type { Column, Dataset, FilterCond, Sorter, TransformConfig, ViewConfig } from '../types';
import { applyFilters, applySorters, applyTransform, isNumeric } from '../utils';
import ColumnSettings from './ColumnSettings';
import FilterBuilder from './FilterBuilder';
import TransformPanel from './TransformPanel';
import ViewManager from './ViewManager';
import SortBuilder from './SortBuilder';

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
  initialViewId,
  initialGlobalViewId,
  onViewChange,
  onUpdated,
}: {
  dataset: Dataset;
  initialViewId: number | null;
  initialGlobalViewId: number | null;
  onViewChange: (viewId: number | null, replace?: boolean, kind?: 'view' | 'global') => void;
  onUpdated: (d: Dataset) => void;
}) {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = useState<FilterCond[]>([]);
  const [sorters, setSorters] = useState<Sorter[]>([]);
  const [transform, setTransform] = useState<TransformConfig>({ enabled: false });
  const [settingOpen, setSettingOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [transformOpen, setTransformOpen] = useState(false);

  const onResize = (key: string) => (_e: unknown, { size }: { size: { width: number } }) => {
    setWidths((w) => ({ ...w, [key]: Math.round(size.width) }));
  };

  // 数据流：变换 → 筛选 → 排序 → 渲染
  const transformedRows = useMemo(
    () => applyTransform(dataset.rows, dataset.columns, transform),
    [dataset, transform],
  );
  const filteredRows = useMemo(
    () => applyFilters(transformedRows, filters, dataset.columns),
    [transformedRows, filters, dataset.columns],
  );
  const sortedRows = useMemo(
    () => applySorters(filteredRows, sorters, dataset.columns),
    [filteredRows, sorters, dataset.columns],
  );

  const visibleColumns = dataset.columns.filter((c) => !hidden[c.key]);
  const columns: ColumnsType<Record<string, string>> = visibleColumns.map((col, columnIndex) => {
    const w = widths[col.key] ?? 140;
    return {
      title: col.title,
      dataIndex: col.key,
      key: col.key,
      width: w,
      align: isNumeric(col) ? 'right' : 'left',
      ellipsis: true,
      sorter: { multiple: visibleColumns.length - columnIndex },
      sortOrder: sorters.find((s) => s.columnKey === col.key)?.order,
      render: (v: string) => renderCell(v, col),
      onHeaderCell: () => ({ width: w, onResize: onResize(col.key) }) as any,
    };
  });

  const onTableChange: TableProps<Record<string, string>>['onChange'] = (
    _pg,
    _f,
    sorter,
  ) => {
    const sorterList = Array.isArray(sorter) ? sorter : [sorter];
    setSorters(
      sorterList
        .filter((item) => item.order && item.columnKey)
        .map((item) => ({
          columnKey: item.columnKey as string,
          order: item.order as 'ascend' | 'descend',
        })),
    );
  };

  const handleColumnsChange = async (next: Column[]) => {
    const updated = await api.updateDataset(dataset.id, { columns: next });
    onUpdated(updated);
  };

  const viewConfig: ViewConfig = {
    sorters,
    filters,
    columnWidths: widths,
    columnVisibility: hidden,
    transform,
  };
  const applyView = (cfg: ViewConfig) => {
    setSorters(cfg.sorters ?? []);
    setFilters(cfg.filters ?? []);
    setWidths(cfg.columnWidths ?? {});
    setHidden(cfg.columnVisibility ?? {});
    setTransform(cfg.transform ?? { enabled: false });
    setFilterOpen(false);
    setSortOpen(false);
    setTransformOpen(false);
  };

  return (
    <>
      <div style={{ marginBottom: 8 }}>
        <ViewManager
          datasetId={dataset.id}
          columns={dataset.columns}
          initialViewId={initialViewId}
          initialGlobalViewId={initialGlobalViewId}
          viewConfig={viewConfig}
          onApply={applyView}
          onViewChange={onViewChange}
        />
      </div>

      <Space style={{ marginBottom: 8 }}>
        <Button icon={<SettingOutlined />} onClick={() => setSettingOpen(true)}>
          列设置
        </Button>
        <Button
          icon={<SortAscendingOutlined />}
          type={sorters.length ? 'primary' : 'default'}
          onClick={() => setSortOpen((open) => !open)}
        >
          排序{sorters.length ? ` (${sorters.length})` : ''}
        </Button>
        <Button
          icon={<FilterOutlined />}
          type={filters.length ? 'primary' : 'default'}
          onClick={() => setFilterOpen((o) => !o)}
        >
          筛选{filters.length ? ` (${filters.length})` : ''}
        </Button>
        <Button
          icon={<FunctionOutlined />}
          type={transform.enabled ? 'primary' : 'default'}
          onClick={() => setTransformOpen((o) => !o)}
        >
          变换
        </Button>
        <span style={{ color: '#888' }}>
          {sortedRows.length}
          {transform.enabled || filters.length ? ` / ${dataset.rows.length}` : ''} 行
        </span>
      </Space>

      {transformOpen && (
        <TransformPanel columns={dataset.columns} transform={transform} onChange={setTransform} />
      )}
      {sortOpen && (
        <SortBuilder columns={dataset.columns} sorters={sorters} onChange={setSorters} />
      )}
      {filterOpen && (
        <FilterBuilder columns={dataset.columns} filters={filters} onChange={setFilters} />
      )}

      <Table<Record<string, string>>
        components={{ header: { cell: ResizableTitle } }}
        rowKey={(_, i) => String(i)}
        columns={columns}
        dataSource={sortedRows}
        onChange={onTableChange}
        size="small"
        bordered
        scroll={{ x: 'max-content', y: 'calc(100vh - 240px)' }}
        pagination={{
          defaultPageSize: 100,
          pageSizeOptions: [50, 100, 200, 500],
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 行`,
        }}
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
