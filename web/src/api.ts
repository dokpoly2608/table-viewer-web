import type {
  Column,
  Dataset,
  DatasetListItem,
  GlobalView,
  View,
  ViewConfig,
  ViewListItem,
} from './types';

const BASE = '/api';

async function j<T>(url: string, opt?: RequestInit): Promise<T> {
  const r = await fetch(BASE + url, {
    headers: { 'content-type': 'application/json' },
    ...opt,
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json() as Promise<T>;
}

export const api = {
  // —— datasets ——
  listDatasets: () => j<DatasetListItem[]>('/datasets'),
  getDataset: (id: number) => j<Dataset>(`/datasets/${id}`),
  createDataset: (name: string, markdown: string) =>
    j<Dataset>('/datasets', { method: 'POST', body: JSON.stringify({ name, markdown }) }),
  updateDataset: (id: number, body: { name?: string; columns?: Column[]; markdown?: string }) =>
    j<Dataset>(`/datasets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteDataset: (id: number) =>
    j<{ ok: boolean }>(`/datasets/${id}`, { method: 'DELETE' }),

  // —— views ——
  listViews: (datasetId: number) => j<View[]>(`/datasets/${datasetId}/views`),
  createView: (datasetId: number, name: string, config: ViewConfig) =>
    j<View>(`/datasets/${datasetId}/views`, {
      method: 'POST',
      body: JSON.stringify({ name, config }),
    }),
  updateView: (id: number, body: { name?: string; config?: ViewConfig }) =>
    j<View>(`/views/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteView: (id: number) => j<{ ok: boolean }>(`/views/${id}`, { method: 'DELETE' }),

  // —— global views ——
  listGlobalViews: () => j<GlobalView[]>('/global-views'),
  createGlobalView: (name: string, config: ViewConfig) =>
    j<GlobalView>('/global-views', {
      method: 'POST',
      body: JSON.stringify({ name, config }),
    }),
  updateGlobalView: (id: number, body: { name?: string; config?: ViewConfig }) =>
    j<GlobalView>(`/global-views/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteGlobalView: (id: number) =>
    j<{ ok: boolean }>(`/global-views/${id}`, { method: 'DELETE' }),
};
