import Router from '@koa/router';
import { db, nowISO, type ViewRow } from '../db.js';

const router = new Router();

function deserialize(row: ViewRow) {
  return {
    id: row.id,
    dataset_id: row.dataset_id,
    name: row.name,
    config: JSON.parse(row.config),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// 某数据集下的全部视图（列表轻量，不含 config 明文）
router.get('/api/datasets/:id/views', (ctx) => {
  ctx.body = db
    .prepare(
      `SELECT id, dataset_id, name, created_at, updated_at FROM views WHERE dataset_id = ? ORDER BY id ASC`,
    )
    .all(ctx.params.id);
});

// 创建视图
router.post('/api/datasets/:id/views', (ctx) => {
  const datasetId = Number(ctx.params.id);
  const ds = db.prepare(`SELECT id FROM datasets WHERE id = ?`).get(datasetId);
  if (!ds) {
    ctx.status = 404;
    ctx.body = { error: 'dataset not found' };
    return;
  }
  const body = (ctx.request.body ?? {}) as { name?: string; config?: unknown };
  const ts = nowISO();
  const name = body.name?.trim() || `视图 ${ts.slice(11, 19)}`;
  const info = db
    .prepare(
      `INSERT INTO views (dataset_id, name, config, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(datasetId, name, JSON.stringify(body.config ?? {}), ts, ts);
  const row = db.prepare(`SELECT * FROM views WHERE id = ?`).get(info.lastInsertRowid) as
    | ViewRow
    | undefined;
  ctx.body = deserialize(row!);
});

// 更新视图（重命名 / 改 config）
router.patch('/api/views/:id', (ctx) => {
  const row = db.prepare(`SELECT * FROM views WHERE id = ?`).get(ctx.params.id) as
    | ViewRow
    | undefined;
  if (!row) {
    ctx.status = 404;
    ctx.body = { error: 'not found' };
    return;
  }
  const body = (ctx.request.body ?? {}) as { name?: string; config?: unknown };
  const name = typeof body.name === 'string' ? body.name : row.name;
  const config = body.config !== undefined ? JSON.stringify(body.config) : row.config;
  db.prepare(`UPDATE views SET name = ?, config = ?, updated_at = ? WHERE id = ?`).run(
    name,
    config,
    nowISO(),
    ctx.params.id,
  );
  const updated = db.prepare(`SELECT * FROM views WHERE id = ?`).get(ctx.params.id) as
    | ViewRow
    | undefined;
  ctx.body = deserialize(updated!);
});

// 删除视图
router.delete('/api/views/:id', (ctx) => {
  db.prepare(`DELETE FROM views WHERE id = ?`).run(ctx.params.id);
  ctx.body = { ok: true };
});

export default router;
