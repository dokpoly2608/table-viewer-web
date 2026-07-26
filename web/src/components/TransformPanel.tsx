import { Switch, Select, Input, Space, Divider, Tag } from 'antd';
import type { Column, TransformConfig } from '../types';
import { isNumeric } from '../utils';

const AGG_OPTIONS = [
  { label: '求和 sum', value: 'sum' },
  { label: '平均 avg', value: 'avg' },
  { label: '最大 max', value: 'max' },
  { label: '最小 min', value: 'min' },
  { label: '计数 count', value: 'count' },
  { label: '首值 first', value: 'first' },
];

function mappingToText(m?: Record<string, string>): string {
  if (!m) return '';
  return Object.entries(m)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
}
function textToMapping(t: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of t.split(/\n|,;/)) {
    const seg = part.trim();
    if (!seg) continue;
    const idx = seg.indexOf('=');
    if (idx > 0) out[seg.slice(0, idx).trim()] = seg.slice(idx + 1).trim();
  }
  return out;
}

export default function TransformPanel({
  columns,
  transform,
  onChange,
}: {
  columns: Column[];
  transform: TransformConfig;
  onChange: (t: TransformConfig) => void;
}) {
  const update = (patch: Partial<TransformConfig>) => onChange({ ...transform, ...patch });
  const src = transform.sourceColumn;

  return (
    <div style={{ marginBottom: 8, padding: 8, background: '#fafafa', borderRadius: 4 }}>
      <Space>
        <Switch
          checked={transform.enabled}
          onChange={(v) =>
            update({ enabled: v, ...(v && !transform.sourceColumn ? { sourceColumn: columns[0]?.key } : {}) })
          }
        />
        <strong>列变换 + 合并聚合</strong>
      </Space>

      {transform.enabled && (
        <>
          <Space style={{ marginTop: 8 }} wrap>
            <span>变换列：</span>
            <Select
              value={src}
              style={{ width: 160 }}
              options={columns.map((c) => ({ label: c.title, value: c.key }))}
              onChange={(v) => update({ sourceColumn: v })}
            />
            <Switch
              checked={transform.groupBy ?? false}
              onChange={(v) => update({ groupBy: v })}
            />
            <span>合并相同值（分组聚合）</span>
          </Space>

          <div style={{ marginTop: 8 }}>
            <div style={{ marginBottom: 4 }}>
              JS 映射函数（<code>v</code>=当前值，<code>row</code>=整行）：
            </div>
            <Input.TextArea
              value={transform.fn ?? ''}
              rows={2}
              placeholder={`v.split(' ')[0]`}
              style={{ fontFamily: 'monospace' }}
              onChange={(e) => update({ fn: e.target.value })}
            />
          </div>

          <div style={{ marginTop: 8 }}>
            <div style={{ marginBottom: 4 }}>
              显式映射表（每项 <code>原值=新值</code>，逗号分隔；优先于函数）：
            </div>
            <Input.TextArea
              value={mappingToText(transform.mapping)}
              rows={2}
              placeholder="Win32=Windows, Windows=Windows"
              style={{ fontFamily: 'monospace' }}
              onChange={(e) => update({ mapping: textToMapping(e.target.value) })}
            />
          </div>

          {transform.groupBy && (
            <>
              <Divider style={{ margin: '8px 0' }}>各列聚合方式</Divider>
              {columns
                .filter((c) => c.key !== src)
                .map((col) => (
                  <Space
                    key={col.key}
                    style={{ width: '100%', justifyContent: 'space-between', marginBottom: 4 }}
                  >
                    <span>
                      {col.title} <Tag>{col.type}</Tag>
                    </span>
                    <Select
                      size="small"
                      style={{ width: 130 }}
                      options={AGG_OPTIONS}
                      value={
                        transform.aggregations?.[col.key] ??
                        (col.type === 'percentage'
                          ? 'avg'
                          : isNumeric(col)
                            ? 'sum'
                            : 'first')
                      }
                      onChange={(v) =>
                        update({
                          aggregations: {
                            ...(transform.aggregations ?? {}),
                            [col.key]: v,
                          },
                        })
                      }
                    />
                  </Space>
                ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
