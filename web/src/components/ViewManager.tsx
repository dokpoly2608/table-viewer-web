import { useEffect, useState } from 'react';
import { Select, Button, Space, Modal, Input, message, Popconfirm, Segmented } from 'antd';
import {
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  LinkOutlined,
  EditOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import { api } from '../api';
import type { Column, GlobalView, View, ViewConfig } from '../types';
import { matchColumns } from '../utils';

/** 当前激活的视图：数据集视图或全局视图（二选一） */
interface ActiveView {
  kind: 'view' | 'global';
  id: number;
}

/**
 * 视图管理：数据集视图 + 全局视图（跨数据集模板）合并单下拉分组显示。
 * 全局视图为模板式：应用=载入配置，不自动写回；应用前做列匹配校验。
 */
export default function ViewManager({
  datasetId,
  columns,
  initialViewId,
  initialGlobalViewId,
  viewConfig,
  onApply,
  onViewChange,
}: {
  datasetId: number;
  columns: Column[];
  initialViewId: number | null;
  initialGlobalViewId: number | null;
  viewConfig: ViewConfig;
  onApply: (cfg: ViewConfig) => void;
  onViewChange: (viewId: number | null, replace?: boolean, kind?: 'view' | 'global') => void;
}) {
  const [views, setViews] = useState<View[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [globals, setGlobals] = useState<GlobalView[]>([]);
  const [globalsLoaded, setGlobalsLoaded] = useState(false);
  const [current, setCurrent] = useState<ActiveView | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [saveScope, setSaveScope] = useState<'dataset' | 'global'>('dataset');
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  const loadViews = async () => setViews(await api.listViews(datasetId));
  const loadGlobals = async () => setGlobals(await api.listGlobalViews());

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setViews([]);
    setCurrent(null);
    api.listViews(datasetId).then((next) => {
      if (!active) return;
      setViews(next);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [datasetId]);

  // 全局视图与数据集无关，挂载时加载一次
  useEffect(() => {
    let active = true;
    api.listGlobalViews().then((next) => {
      if (!active) return;
      setGlobals(next);
      setGlobalsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // 链接恢复：view= 与 gview= 互斥，按 URL 里出现的那个应用
  useEffect(() => {
    if (!loaded || !globalsLoaded) return;
    if (initialGlobalViewId != null) {
      const gv = globals.find((g) => g.id === initialGlobalViewId);
      if (!gv) {
        setCurrent(null);
        onApply({});
        onViewChange(null, true, 'global');
        message.warning('链接中的全局视图不存在，已打开默认数据集');
        return;
      }
      setCurrent({ kind: 'global', id: gv.id });
      onApply(gv.config);
      return;
    }
    if (initialViewId == null) {
      setCurrent(null);
      onApply({});
      return;
    }
    const view = views.find((item) => item.id === initialViewId);
    if (!view) {
      setCurrent(null);
      onApply({});
      onViewChange(null, true);
      message.warning('链接中的已保存视图不存在，已打开默认数据集');
      return;
    }
    setCurrent({ kind: 'view', id: view.id });
    onApply(view.config);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialViewId, initialGlobalViewId, loaded, globalsLoaded, views, globals]);

  const applyDatasetView = (id: number) => {
    const v = views.find((x) => x.id === id);
    if (!v) return;
    onApply(v.config);
    setCurrent({ kind: 'view', id });
    onViewChange(id, false, 'view');
  };

  /** 应用全局视图（模板式）+ 应用前列匹配校验 */
  const applyGlobalView = (gv: GlobalView) => {
    const { matched, total } = matchColumns(gv.config, columns);
    const doApply = () => {
      onApply(gv.config);
      setCurrent({ kind: 'global', id: gv.id });
      onViewChange(gv.id, false, 'global');
      if (total > 0 && matched < total) {
        message.info(`已应用全局视图：${matched}/${total} 个引用列在当前数据集生效`);
      }
    };
    if (total > 0 && matched === 0) {
      Modal.confirm({
        title: '列不匹配',
        content: `该全局视图引用的 ${total} 个列在当前数据集均不存在，套用后排序/筛选等可能全部失效。仍要应用吗？`,
        okText: '仍要应用',
        cancelText: '取消',
        onOk: doApply,
        onCancel: () => {
          // 取消则回退为未选择状态（同步清掉 URL 中的 gview）
          setCurrent(null);
          onViewChange(null, false, 'global');
        },
      });
      return;
    }
    doApply();
  };

  const onSelectChange = (value: string) => {
    if (value == null) return; // onClear 单独处理
    const [kind, idStr] = value.split(':');
    const id = Number(idStr);
    if (kind === 'g') {
      const gv = globals.find((g) => g.id === id);
      if (gv) applyGlobalView(gv);
    } else {
      applyDatasetView(id);
    }
  };

  const openSave = () => {
    setName('');
    setSaveScope('dataset');
    setSaving(true);
  };
  const doSave = async () => {
    if (!name.trim()) {
      message.warning('请输入视图名称');
      return;
    }
    if (saveScope === 'global') {
      const g = await api.createGlobalView(name.trim(), viewConfig);
      await loadGlobals();
      setSaving(false);
      setCurrent({ kind: 'global', id: g.id });
      onViewChange(g.id, false, 'global');
      message.success('已保存全局视图');
      return;
    }
    const v = await api.createView(datasetId, name.trim(), viewConfig);
    await loadViews();
    setSaving(false);
    setCurrent({ kind: 'view', id: v.id });
    onViewChange(v.id, false, 'view');
    message.success('已保存视图');
  };
  const update = async () => {
    if (!current) {
      message.warning('未选中视图');
      return;
    }
    if (current.kind === 'global') {
      await api.updateGlobalView(current.id, { config: viewConfig });
      await loadGlobals();
      message.success('已更新当前全局视图');
      return;
    }
    await api.updateView(current.id, { config: viewConfig });
    await loadViews();
    message.success('已更新当前视图');
  };
  const currentName =
    current?.kind === 'global'
      ? globals.find((g) => g.id === current.id)?.name
      : current
        ? views.find((v) => v.id === current.id)?.name
        : undefined;
  const openRename = () => {
    if (!current || !currentName) return;
    setRenameValue(currentName);
    setRenaming(true);
  };
  const rename = async () => {
    if (!current || !renameValue.trim()) {
      message.warning('请输入视图名称');
      return;
    }
    if (current.kind === 'global') {
      await api.updateGlobalView(current.id, { name: renameValue.trim() });
      await loadGlobals();
    } else {
      await api.updateView(current.id, { name: renameValue.trim() });
      await loadViews();
    }
    setRenaming(false);
    message.success('视图已重命名');
  };
  const remove = async () => {
    if (!current) return;
    if (current.kind === 'global') {
      await api.deleteGlobalView(current.id);
      await loadGlobals();
      onViewChange(null, false, 'global');
    } else {
      await api.deleteView(current.id);
      await loadViews();
      onViewChange(null, false, 'view');
    }
    setCurrent(null);
    onApply({});
    message.success('已删除');
  };

  const clearView = () => {
    setCurrent(null);
    onApply({});
    onViewChange(null);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    message.success('已复制当前数据集与视图链接');
  };

  // 分组下拉：空组不显示；全局视图带列匹配度
  const datasetOptions = views.map((v) => ({ label: v.name, value: `v:${v.id}` }));
  const globalOptions = globals.map((g) => {
    const { matched, total } = matchColumns(g.config, columns);
    const label = total > 0 ? `${g.name}（匹配 ${matched}/${total} 列）` : g.name;
    return { label, value: `g:${g.id}` };
  });
  const options = [
    ...(datasetOptions.length ? [{ label: '数据集视图', options: datasetOptions }] : []),
    ...(globalOptions.length ? [{ label: '全局视图', options: globalOptions }] : []),
  ];

  return (
    <>
      <Space>
        <span style={{ color: '#888' }}>视图：</span>
        <Select
          style={{ width: 260 }}
          placeholder="选择视图（数据集 / 全局）"
          value={current ? `${current.kind === 'global' ? 'g' : 'v'}:${current.id}` : undefined}
          onChange={onSelectChange}
          options={options}
          allowClear
          onClear={clearView}
        />
        <Button
          size="small"
          icon={<LinkOutlined />}
          onClick={copyLink}
          disabled={current == null}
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
          disabled={current == null}
        >
          重命名
        </Button>
        <Button
          size="small"
          icon={<SaveOutlined />}
          onClick={update}
          disabled={current == null}
        >
          更新
        </Button>
        <Popconfirm title="删除当前视图？" onConfirm={remove}>
          <Button
            size="small"
            icon={<DeleteOutlined />}
            danger
            disabled={current == null}
          />
        </Popconfirm>
      </Space>
      <Modal
        title="保存视图"
        open={saving}
        onCancel={() => setSaving(false)}
        onOk={doSave}
        okText="保存"
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Segmented
            value={saveScope}
            onChange={(v) => setSaveScope(v as 'dataset' | 'global')}
            options={[
              { label: '本数据集', value: 'dataset' },
              { label: '全局（跨数据集模板）', value: 'global', icon: <GlobalOutlined /> },
            ]}
          />
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              saveScope === 'global' ? '全局视图名称（如：大盘机型）' : '视图名称（如：默认 / 大盘机型）'
            }
            onPressEnter={doSave}
            autoFocus
          />
          {saveScope === 'global' && (
            <div style={{ color: '#888', fontSize: 12 }}>
              全局视图按列名匹配套用到任意数据集；列结构相同的数据集效果一致。
            </div>
          )}
        </Space>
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
