import { useEffect, useState } from 'react';
import { Select, Button, Space, Modal, Input, message, Popconfirm } from 'antd';
import {
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  LinkOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { api } from '../api';
import type { View, ViewConfig } from '../types';

/** 视图管理：存为/切换/更新/删除 命名视图 */
export default function ViewManager({
  datasetId,
  initialViewId,
  viewConfig,
  onApply,
  onViewChange,
}: {
  datasetId: number;
  initialViewId: number | null;
  viewConfig: ViewConfig;
  onApply: (cfg: ViewConfig) => void;
  onViewChange: (viewId: number | null, replace?: boolean) => void;
}) {
  const [views, setViews] = useState<View[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  const load = async () => setViews(await api.listViews(datasetId));
  useEffect(() => {
    let active = true;
    setLoaded(false);
    setViews([]);
    setCurrentId(null);
    api.listViews(datasetId).then((next) => {
      if (!active) return;
      setViews(next);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [datasetId]);

  useEffect(() => {
    if (!loaded) return;
    if (initialViewId == null) {
      setCurrentId(null);
      onApply({});
      return;
    }
    const view = views.find((item) => item.id === initialViewId);
    if (!view) {
      setCurrentId(null);
      onApply({});
      onViewChange(null, true);
      message.warning('链接中的已保存视图不存在，已打开默认数据集');
      return;
    }
    setCurrentId(view.id);
    onApply(view.config);
  }, [initialViewId, loaded, views]);

  const applyView = (id: number) => {
    const v = views.find((x) => x.id === id);
    if (v) {
      onApply(v.config);
      setCurrentId(id);
      onViewChange(id);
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
    onViewChange(v.id);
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
  const openRename = () => {
    const current = views.find((view) => view.id === currentId);
    if (!current) return;
    setRenameValue(current.name);
    setRenaming(true);
  };
  const rename = async () => {
    if (currentId == null || !renameValue.trim()) {
      message.warning('请输入视图名称');
      return;
    }
    await api.updateView(currentId, { name: renameValue.trim() });
    await load();
    setRenaming(false);
    message.success('视图已重命名');
  };
  const remove = async () => {
    if (currentId == null) return;
    await api.deleteView(currentId);
    setCurrentId(null);
    onApply({});
    onViewChange(null);
    await load();
    message.success('已删除');
  };

  const clearView = () => {
    setCurrentId(null);
    onApply({});
    onViewChange(null);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    message.success('已复制当前数据集与视图链接');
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
          onClear={clearView}
        />
        <Button
          size="small"
          icon={<LinkOutlined />}
          onClick={copyLink}
          disabled={currentId == null}
        >
          复制链接
        </Button>
        <Button size="small" icon={<PlusOutlined />} onClick={openSave}>
          存为
        </Button>
        <Button
          size="small"
          icon={<EditOutlined />}
          onClick={openRename}
          disabled={currentId == null}
        >
          重命名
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
      <Modal
        title="重命名视图"
        open={renaming}
        onCancel={() => setRenaming(false)}
        onOk={rename}
        okText="保存"
      >
        <Input
          value={renameValue}
          onChange={(event) => setRenameValue(event.target.value)}
          onPressEnter={rename}
          autoFocus
        />
      </Modal>
    </>
  );
}
