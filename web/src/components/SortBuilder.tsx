import { Button, Select, Space } from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import type { Column, Sorter } from '../types';

const ORDER_OPTIONS = [
  { label: '升序', value: 'ascend' },
  { label: '降序', value: 'descend' },
];

export default function SortBuilder({
  columns,
  sorters,
  onChange,
}: {
  columns: Column[];
  sorters: Sorter[];
  onChange: (sorters: Sorter[]) => void;
}) {
  const update = (index: number, patch: Partial<Sorter>) =>
    onChange(sorters.map((sorter, sorterIndex) =>
      sorterIndex === index ? { ...sorter, ...patch } : sorter,
    ));
  const remove = (index: number) =>
    onChange(sorters.filter((_, sorterIndex) => sorterIndex !== index));
  const move = (index: number, offset: number) => {
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= sorters.length) return;
    const next = [...sorters];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    onChange(next);
  };
  const add = () => {
    const used = new Set(sorters.map((sorter) => sorter.columnKey));
    const column = columns.find((candidate) => !used.has(candidate.key));
    if (!column) return;
    onChange([...sorters, { columnKey: column.key, order: 'ascend' }]);
  };

  return (
    <div style={{ marginBottom: 8, padding: 8, background: '#fafafa', borderRadius: 4 }}>
      <div style={{ marginBottom: 8, color: '#888' }}>
        从上到下依次比较；前面的字段优先级更高。
      </div>
      <Space direction="vertical" style={{ width: '100%' }}>
        {sorters.map((sorter, index) => (
          <Space key={`${sorter.columnKey}-${index}`} wrap>
            <span style={{ width: 56 }}>第 {index + 1} 级</span>
            <Select
              showSearch
              value={sorter.columnKey}
              style={{ width: 180 }}
              options={columns.map((column) => ({
                label: column.title,
                value: column.key,
                disabled: sorters.some(
                  (candidate, candidateIndex) =>
                    candidateIndex !== index && candidate.columnKey === column.key,
                ),
              }))}
              onChange={(columnKey) => update(index, { columnKey })}
            />
            <Select
              value={sorter.order}
              style={{ width: 90 }}
              options={ORDER_OPTIONS}
              onChange={(order) => update(index, { order })}
            />
            <Button
              icon={<ArrowUpOutlined />}
              disabled={index === 0}
              onClick={() => move(index, -1)}
            />
            <Button
              icon={<ArrowDownOutlined />}
              disabled={index === sorters.length - 1}
              onClick={() => move(index, 1)}
            />
            <Button icon={<DeleteOutlined />} onClick={() => remove(index)} />
          </Space>
        ))}
        <Button
          type="dashed"
          icon={<PlusOutlined />}
          disabled={sorters.length >= columns.length}
          onClick={add}
        >
          添加排序字段
        </Button>
      </Space>
    </div>
  );
}
