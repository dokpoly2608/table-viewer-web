import { Drawer, Checkbox, Select, Switch, Space, Tag, Empty } from 'antd';
import type { Column, ColumnType } from '../types';

const TYPE_OPTIONS = [
  { label: '文本', value: 'text' },
  { label: '整数', value: 'integer' },
  { label: '数字', value: 'number' },
  { label: '百分比', value: 'percentage' },
];
const NUMERIC: ColumnType[] = ['integer', 'number', 'percentage'];

/**
 * 列设置：数据集级（类型/千分位，改完 PATCH 持久化）+ 视图级（显隐，本地 state）
 */
export default function ColumnSettings({
  open,
  columns,
  visibility,
  onClose,
  onColumnsChange,
  onVisibilityChange,
}: {
  open: boolean;
  columns: Column[];
  visibility: Record<string, boolean>;
  onClose: () => void;
  onColumnsChange: (next: Column[]) => void;
  onVisibilityChange: (v: Record<string, boolean>) => void;
}) {
  const setCol = (key: string, patch: Partial<Column>) =>
    onColumnsChange(columns.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const toggleVis = (key: string, checked: boolean) =>
    onVisibilityChange({ ...visibility, [key]: !checked });

  return (
    <Drawer title="列设置（类型 / 千分位 / 显隐）" open={open} onClose={onClose} width={460}>
      {columns.length === 0 ? (
        <Empty />
      ) : (
        columns.map((c) => {
          const isNum = NUMERIC.includes(c.type);
          const isHidden = !!visibility[c.key];
          return (
            <div key={c.key} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Space>
                  <Checkbox checked={!isHidden} onChange={(e) => toggleVis(c.key, e.target.checked)} />
                  <strong>{c.title}</strong>
                  <Tag>{c.type}</Tag>
                </Space>
              </Space>
              <Space style={{ marginTop: 8, paddingLeft: 26 }} size="middle">
                <span>类型：</span>
                <Select
                  size="small"
                  value={c.type}
                  style={{ width: 110 }}
                  options={TYPE_OPTIONS}
                  onChange={(v) => setCol(c.key, { type: v })}
                />
                {isNum && (
                  <>
                    <span>千分位：</span>
                    <Switch
                      size="small"
                      checked={c.thousands}
                      onChange={(v) => setCol(c.key, { thousands: v })}
                    />
                  </>
                )}
              </Space>
            </div>
          );
        })
      )}
    </Drawer>
  );
}
