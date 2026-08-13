import { useState } from 'react';
import { Input, Button, Card, Space, message } from 'antd';
import { api } from '../api';
import type { Dataset } from '../types';

const { TextArea } = Input;

/**
 * 粘贴表格数据。
 * - 新建模式（默认）：走 POST 创建新数据集，成功后 onCreated(id)。
 * - 替换模式（传入 datasetId）：走 PATCH 替换现有数据集的 rows/columns，
 *   id 与其下视图不变，成功后 onReplaced(updated)。
 */
export default function MarkdownInput({
  onCreated,
  datasetId,
  onReplaced,
}: {
  onCreated?: (id: number) => void;
  datasetId?: number;
  onReplaced?: (d: Dataset) => void;
}) {
  const replaceMode = datasetId != null;
  const [name, setName] = useState('');
  const [md, setMd] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!md.trim()) {
      message.warning('请粘贴 markdown 表格');
      return;
    }
    setLoading(true);
    try {
      if (replaceMode && datasetId != null) {
        const d = await api.updateDataset(datasetId, { markdown: md });
        message.success(`已替换数据：${d.name}（${d.row_count} 行），视图已保留`);
        setMd('');
        setName('');
        onReplaced?.(d);
      } else {
        const d = await api.createDataset(name.trim(), md);
        message.success(`已创建：${d.name}（${d.row_count} 行）`);
        setMd('');
        setName('');
        onCreated?.(d.id);
      }
    } catch (e) {
      message.error((replaceMode ? '替换失败：' : '创建失败：') + (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      title={replaceMode ? '替换数据（保留视图与列类型）' : '粘贴表格数据'}
      style={{ maxWidth: 960 }}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        {!replaceMode && (
          <Input
            placeholder="数据集名称（可选，留空自动命名）"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
        <TextArea
          value={md}
          onChange={(e) => setMd(e.target.value)}
          placeholder={
            '支持自动识别：markdown 管道表 / CSV / TSV(Tab) / 空格对齐表 / JSON 数组\n\n' +
            '| platform | cores |\n| --- | --- |\n| Linux | 8 |\n\n' +
            '或 CSV：name,age\\nAlice,30\n或 JSON：[{\"name\":\"a\",\"age\":1}]'
          }
          autoSize={{ minRows: 10, maxRows: 24 }}
          style={{ fontFamily: 'monospace' }}
        />
        <Button type="primary" loading={loading} onClick={submit}>
          {replaceMode ? '解析并替换' : '解析并保存'}
        </Button>
      </Space>
    </Card>
  );
}
