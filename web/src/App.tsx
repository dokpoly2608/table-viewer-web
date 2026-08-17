import { useEffect, useState } from 'react';
import {
  Layout,
  Menu,
  Button,
  Empty,
  Spin,
  Typography,
  Popconfirm,
  Modal,
  Input,
  message,
} from 'antd';
import { PlusOutlined, DeleteOutlined, EditOutlined, SwapOutlined } from '@ant-design/icons';
import { api } from './api';
import type { Dataset, DatasetListItem } from './types';
import MarkdownInput from './components/MarkdownInput';
import DataTable from './components/DataTable';

const { Sider, Content } = Layout;
const { Title, Text } = Typography;

function parseId(value: string | null) {
  if (!value) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function readUrlSelection() {
  const params = new URLSearchParams(window.location.search);
  const datasetId = parseId(params.get('dataset'));
  return {
    datasetId,
    viewId: datasetId == null ? null : parseId(params.get('view')),
    globalViewId: datasetId == null ? null : parseId(params.get('gview')),
  };
}

function writeUrlSelection(
  datasetId: number | null,
  viewId: number | null,
  replace = false,
  kind: 'view' | 'global' = 'view',
) {
  const url = new URL(window.location.href);
  if (datasetId == null) {
    url.searchParams.delete('dataset');
    url.searchParams.delete('view');
    url.searchParams.delete('gview');
  } else {
    url.searchParams.set('dataset', String(datasetId));
    // view= 与 gview= 互斥：激活哪个留哪个
    if (viewId == null) {
      url.searchParams.delete(kind === 'global' ? 'gview' : 'view');
    } else {
      url.searchParams.delete(kind === 'global' ? 'view' : 'gview');
      url.searchParams.set(kind === 'global' ? 'gview' : 'view', String(viewId));
    }
  }
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
}

export default function App() {
  const [list, setList] = useState<DatasetListItem[]>([]);
  const [current, setCurrent] = useState<Dataset | null>(null);
  const [currentViewId, setCurrentViewId] = useState<number | null>(null);
  const [currentGlobalViewId, setCurrentGlobalViewId] = useState<number | null>(null);
  const [mode, setMode] = useState<'view' | 'new'>('view');
  const [loading, setLoading] = useState(false);
  const [renamingDataset, setRenamingDataset] = useState(false);
  const [datasetName, setDatasetName] = useState('');
  const [replacingData, setReplacingData] = useState(false);

  const refreshList = async () => setList(await api.listDatasets());

  const openDataset = async (
    id: number,
    viewId: number | null = null,
    historyMode: 'push' | 'replace' | 'none' = 'push',
    globalViewId: number | null = null,
  ) => {
    setLoading(true);
    try {
      setCurrent(await api.getDataset(id));
      setCurrentViewId(viewId);
      setCurrentGlobalViewId(globalViewId);
      setMode('view');
      if (historyMode !== 'none') {
        writeUrlSelection(id, viewId ?? globalViewId, historyMode === 'replace', viewId != null ? 'view' : 'global');
      }
    } catch (e) {
      message.error('加载失败：' + (e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshList();
    const openFromUrl = () => {
      const selection = readUrlSelection();
      if (selection.datasetId == null) {
        setCurrent(null);
        setCurrentViewId(null);
        setCurrentGlobalViewId(null);
        setMode('view');
        return;
      }
      openDataset(selection.datasetId, selection.viewId, 'none', selection.globalViewId);
    };
    openFromUrl();
    window.addEventListener('popstate', openFromUrl);
    return () => window.removeEventListener('popstate', openFromUrl);
  }, []);

  const handleCreated = async (id: number) => {
    await refreshList();
    await openDataset(id);
  };

  const handleDelete = async (id: number) => {
    await api.deleteDataset(id);
    message.success('已删除');
    if (current?.id === id) {
      setCurrent(null);
      setCurrentViewId(null);
      setCurrentGlobalViewId(null);
      writeUrlSelection(null, null);
    }
    await refreshList();
  };

  const handleNew = () => {
    setCurrent(null);
    setCurrentViewId(null);
    setCurrentGlobalViewId(null);
    setMode('new');
    writeUrlSelection(null, null);
  };

  const handleViewChange = (
    viewId: number | null,
    replace = false,
    kind: 'view' | 'global' = 'view',
  ) => {
    if (!current) return;
    if (kind === 'global') {
      setCurrentGlobalViewId(viewId);
      // 激活全局视图时清掉数据集视图选中
      if (viewId != null) setCurrentViewId(null);
    } else {
      setCurrentViewId(viewId);
      if (viewId != null) setCurrentGlobalViewId(null);
    }
    writeUrlSelection(current.id, viewId, replace, kind);
  };

  const openDatasetRename = () => {
    if (!current) return;
    setDatasetName(current.name);
    setRenamingDataset(true);
  };

  const renameDataset = async () => {
    if (!current || !datasetName.trim()) {
      message.warning('请输入数据集名称');
      return;
    }
    const updated = await api.updateDataset(current.id, { name: datasetName.trim() });
    setCurrent(updated);
    setRenamingDataset(false);
    await refreshList();
    message.success('数据集已重命名');
  };

  const handleDataReplaced = async (updated: Dataset) => {
    setCurrent(updated);
    setReplacingData(false);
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
          <Button block type="primary" icon={<PlusOutlined />} onClick={handleNew}>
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
                <Button size="small" type="text" icon={<EditOutlined />} onClick={openDatasetRename}>
                  重命名
                </Button>
                <Button
                  size="small"
                  type="text"
                  icon={<SwapOutlined />}
                  onClick={() => setReplacingData(true)}
                >
                  替换数据
                </Button>
                <Text type="secondary">
                  {current.row_count} 行 · {current.columns.length} 列
                </Text>
              </div>
              <DataTable
                key={current.id}
                dataset={current}
                initialViewId={currentViewId}
                initialGlobalViewId={currentGlobalViewId}
                onViewChange={handleViewChange}
                onUpdated={setCurrent}
              />
            </>
          ) : (
            <Empty description="选择左侧数据集，或点击「新建数据集」" style={{ marginTop: 80 }} />
          )}
        </Spin>
      </Content>
      <Modal
        title="重命名数据集"
        open={renamingDataset}
        onCancel={() => setRenamingDataset(false)}
        onOk={renameDataset}
        okText="保存"
      >
        <Input
          value={datasetName}
          onChange={(event) => setDatasetName(event.target.value)}
          onPressEnter={renameDataset}
          autoFocus
        />
      </Modal>
      <Modal
        title="替换数据"
        open={replacingData}
        onCancel={() => setReplacingData(false)}
        footer={null}
        width={760}
      >
        {current && (
          <MarkdownInput datasetId={current.id} onReplaced={handleDataReplaced} />
        )}
      </Modal>
    </Layout>
  );
}
