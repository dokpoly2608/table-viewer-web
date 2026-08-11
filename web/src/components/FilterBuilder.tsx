import { Select, Input, Button, Space } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Column, FilterCond } from '../types';
import { isNumeric } from '../utils';

const TEXT_OPS = [
  { label: '包含', value: 'contains' },
  { label: '等于', value: 'eq' },
  { label: '不等于', value: 'notEq' },
  { label: '开头是', value: 'startsWith' },
];
const NUM_OPS = [
  { label: '等于', value: 'eq' },
  { label: '大于', value: 'gt' },
  { label: '≥', value: 'gte' },
  { label: '小于', value: 'lt' },
  { label: '≤', value: 'lte' },
  { label: '介于', value: 'between' },
];
const VALUE_MODES = [
  { label: '固定值', value: 'literal' },
  { label: '另一个字段', value: 'column' },
];

export default function FilterBuilder({
  columns,
  filters,
  onChange,
}: {
  columns: Column[];
  filters: FilterCond[];
  onChange: (f: FilterCond[]) => void;
}) {
  const colMap = new Map(columns.map((c) => [c.key, c]));

  const update = (i: number, patch: Partial<FilterCond>) =>
    onChange(filters.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const add = () =>
    onChange([
      ...filters,
      { columnKey: columns[0]?.key ?? '', op: 'contains', value: '', valueMode: 'literal' },
    ]);
  const remove = (i: number) => onChange(filters.filter((_, idx) => idx !== i));

  if (!columns.length) return null;

  return (
    <div style={{ marginBottom: 8, padding: 8, background: '#fafafa', borderRadius: 4 }}>
      <Space direction="vertical" style={{ width: '100%' }}>
        {filters.map((f, i) => {
          const col = colMap.get(f.columnKey);
          const num = col ? isNumeric(col) : false;
          const valueMode = f.valueMode ?? 'literal';
          const ops = (num ? NUM_OPS : TEXT_OPS).filter(
            (option) => valueMode === 'literal' || option.value !== 'between',
          );
          const opValid = ops.some((o) => o.value === f.op);
          const otherColumns = columns.filter((column) => column.key !== f.columnKey);
          return (
            <Space key={i} wrap>
              <Select
                value={f.columnKey}
                style={{ width: 150 }}
                options={columns.map((c) => ({ label: c.title, value: c.key }))}
                onChange={(v) => {
                  const newCol = colMap.get(v);
                  const newNum = newCol ? isNumeric(newCol) : false;
                  update(i, {
                    columnKey: v,
                    op: newNum ? 'eq' : 'contains',
                    value2: undefined,
                    valueColumnKey:
                      f.valueColumnKey === v
                        ? columns.find((column) => column.key !== v)?.key
                        : f.valueColumnKey,
                  });
                }}
              />
              <Select
                value={opValid ? f.op : ops[0].value}
                style={{ width: 90 }}
                options={ops}
                onChange={(v) => update(i, { op: v })}
              />
              <Select
                value={valueMode}
                style={{ width: 110 }}
                options={VALUE_MODES}
                onChange={(mode) =>
                  update(i, {
                    valueMode: mode,
                    op: mode === 'column' && f.op === 'between' ? 'eq' : f.op,
                    valueColumnKey:
                      mode === 'column'
                        ? f.valueColumnKey ?? otherColumns[0]?.key
                        : f.valueColumnKey,
                  })
                }
              />
              {valueMode === 'column' ? (
                <Select
                  showSearch
                  value={f.valueColumnKey}
                  style={{ width: 150 }}
                  placeholder="选择字段"
                  options={otherColumns.map((column) => ({
                    label: column.title,
                    value: column.key,
                  }))}
                  onChange={(value) => update(i, { valueColumnKey: value })}
                />
              ) : (
                <Input
                  value={f.value}
                  style={{ width: 130 }}
                  placeholder="值"
                  onChange={(e) => update(i, { value: e.target.value })}
                />
              )}
              {valueMode === 'literal' && f.op === 'between' && (
                <Input
                  value={f.value2 ?? ''}
                  style={{ width: 130 }}
                  placeholder="到"
                  onChange={(e) => update(i, { value2: e.target.value })}
                />
              )}
              <Button icon={<DeleteOutlined />} onClick={() => remove(i)} />
            </Space>
          );
        })}
        <Button type="dashed" icon={<PlusOutlined />} onClick={add}>
          添加条件
        </Button>
      </Space>
    </div>
  );
}
