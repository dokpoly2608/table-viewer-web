import { useState } from 'react';
import { Input, Button, Card, Space, message } from 'antd';
import { api } from '../api';

const { TextArea } = Input;

export default function MarkdownInput({
  onCreated,
}: {
  onCreated: (id: number) => void;
}) {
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
      const d = await api.createDataset(name.trim(), md);
      message.success(`已创建：${d.name}（${d.row_count} 行）`);
      setMd('');
      setName('');
      onCreated(d.id);
    } catch (e) {
      message.error('创建失败：' + (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title="粘贴 markdown 表格" style={{ maxWidth: 960 }}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Input
          placeholder="数据集名称（可选，留空自动命名）"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextArea
          value={md}
          onChange={(e) => setMd(e.target.value)}
          placeholder={'| platform | cpu_cores | req_cnt |\n| --- | --- | --- |\n| Linux | 8 | 100 |'}
          autoSize={{ minRows: 10, maxRows: 24 }}
          style={{ fontFamily: 'monospace' }}
        />
        <Button type="primary" loading={loading} onClick={submit}>
          解析并保存
        </Button>
      </Space>
    </Card>
  );
}
