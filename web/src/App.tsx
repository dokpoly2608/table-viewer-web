import { useEffect, useState } from 'react';
import { Layout, Menu, Button, Empty, Spin, Typography, Popconfirm, message } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { api } from './api';
import type { Dataset, DatasetListItem } from './types';
import MarkdownInput from './components/MarkdownInput';
import DataTable from './components/DataTable';

const { Sider, Content } = Layout;
const { Title, Text } = Typography;

export default function App() {
  const [list, setList] = useState<DatasetListItem[]>([]);
  const [current, setCurrent] = useState<Dataset | null>(null);
  const [mode, setMode] = useState<'view' | 'new'>('view');
  const [loading, setLoading] = useState(false);

  const refreshList = async () => setList(await api.listDatasets());

  useEffect(() => {
    refreshList();
  }, []);

  const openDataset = async (id: number) => {
    setLoading(true);
    try {
      setCurrent(await api.getDataset(id));
      setMode('view');
    } catch (e) {
      message.error('加载失败：' + (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreated = async (id: number) => {
    await refreshList();
    await openDataset(id);
  };

  const handleDelete = async (id: number) => {
    await api.deleteDataset(id);
    message.success('已删除');
    if (current?.id === id) setCurrent(null);
    await refreshList();
  };

  return (
    <Layout style={{ height: '100vh' }}>
      <Sider
        width={260}
        theme="light"
        style={{ borderRight: '1px solid #eee', overflow: 'auto' }}
      >
        <div style={{ padding: 12 }}>
          <Title level={5} style={{ margin: '4px 0 12px' }}>
            📑 Markdown 表格查看器
          </Title>
          <Button block type="primary" icon={<PlusOutlined />} onClick={() => setMode('new')}>
            新建数据集
          </Button>
        </div>
        <Menu
          mode="inline"
          selectedKeys={current ? [String(current.id)] : []}
          items={list.map((d) => ({
            key: String(d.id),
            label: (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {d.name}
                </span>
                <Popconfirm title="删除该数据集？" onConfirm={() => handleDelete(d.id)}>
                  <DeleteOutlined
                    onClick={(e) => e.stopPropagation()}
                    style={{ color: '#999', marginLeft: 8 }}
                  />
                </Popconfirm>
              </div>
            ),
          }))}
          onClick={({ key }) => openDataset(Number(key))}
        />
      </Sider>
      <Content style={{ padding: 16, overflow: 'auto', background: '#fff' }}>
        <Spin spinning={loading}>
          {mode === 'new' ? (
            <MarkdownInput onCreated={handleCreated} />
          ) : current ? (
            <>
              <div
                style={{
                  marginBottom: 12,
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 12,
                }}
              >
                <Title level={4} style={{ margin: 0 }}>
                  {current.name}
                </Title>
                <Text type="secondary">
                  {current.row_count} 行 · {current.columns.length} 列
                </Text>
              </div>
              <DataTable key={current.id} dataset={current} onUpdated={setCurrent} />
            </>
          ) : (
            <Empty description="选择左侧数据集，或点击「新建数据集」" style={{ marginTop: 80 }} />
          )}
        </Spin>
      </Content>
    </Layout>
  );
}
