import { useEffect, useState } from 'react';
import { Select, Button, Space, Modal, Input, message, Popconfirm } from 'antd';
import { SaveOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { api } from '../api';
import type { View, ViewConfig } from '../types';

/** 视图管理：存为/切换/更新/删除 命名视图 */
export default function ViewManager({
  datasetId,
  viewConfig,
  onApply,
}: {
  datasetId: number;
  viewConfig: ViewConfig;
  onApply: (cfg: ViewConfig) => void;
}) {
  const [views, setViews] = useState<View[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');

  const load = async () => setViews(await api.listViews(datasetId));
  useEffect(() => {
    load();
    setCurrentId(null);
  }, [datasetId]);

  const applyView = (id: number) => {
    const v = views.find((x) => x.id === id);
    if (v) {
      onApply(v.config);
      setCurrentId(id);
    }
  };
  const openSave = () => {
    setName('');
    setSaving(true);
  };
  const doSave = async () => {
    if (!name.trim()) {
      message.warning('请输入视图名称');
      return;
    }
    const v = await api.createView(datasetId, name.trim(), viewConfig);
    await load();
    setSaving(false);
    setCurrentId(v.id);
    message.success('已保存视图');
  };
  const update = async () => {
    if (currentId == null) {
      message.warning('未选中视图');
      return;
    }
    await api.updateView(currentId, { config: viewConfig });
    await load();
    message.success('已更新当前视图');
  };
  const remove = async () => {
    if (currentId == null) return;
    await api.deleteView(currentId);
    setCurrentId(null);
    await load();
    message.success('已删除');
  };

  return (
    <>
      <Space>
        <span style={{ color: '#888' }}>视图：</span>
        <Select
          style={{ width: 170 }}
          placeholder="选择已保存视图"
          value={currentId ?? undefined}
          onChange={applyView}
          options={views.map((v) => ({ label: v.name, value: v.id }))}
          allowClear
          onClear={() => setCurrentId(null)}
        />
        <Button size="small" icon={<PlusOutlined />} onClick={openSave}>
          存为
        </Button>
        <Button
          size="small"
          icon={<SaveOutlined />}
          onClick={update}
          disabled={currentId == null}
        >
          更新
        </Button>
        <Popconfirm title="删除当前视图？" onConfirm={remove}>
          <Button
            size="small"
            icon={<DeleteOutlined />}
            danger
            disabled={currentId == null}
          />
        </Popconfirm>
      </Space>
      <Modal
        title="保存为新视图"
        open={saving}
        onCancel={() => setSaving(false)}
        onOk={doSave}
        okText="保存"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="视图名称（如：默认 / 大盘机型）"
          onPressEnter={doSave}
          autoFocus
        />
      </Modal>
    </>
  );
}
