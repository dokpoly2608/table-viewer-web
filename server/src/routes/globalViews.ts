import Router from '@koa/router';
import { db, nowISO, type GlobalViewRow } from '../db.js';

const router = new Router({ prefix: '/api/global-views' });

function deserialize(row: GlobalViewRow) {
  return {
    id: row.id,
    name: row.name,
    config: JSON.parse(row.config),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// 全部全局视图（含 config，便于前端直接载入）
router.get('/', (ctx) => {
  const rows = db
    .prepare(`SELECT * FROM global_views ORDER BY id ASC`)
    .all() as GlobalViewRow[];
  ctx.body = rows.map(deserialize);
});

// 创建全局视图
router.post('/', (ctx) => {
  const body = (ctx.request.body ?? {}) as { name?: string; config?: unknown };
  const ts = nowISO();
  const name = body.name?.trim() || `全局视图 ${ts.slice(11, 19)}`;
  const info = db
    .prepare(
      `INSERT INTO global_views (name, config, created_at, updated_at) VALUES (?, ?, ?, ?)`,
    )
    .run(name, JSON.stringify(body.config ?? {}), ts, ts);
  const row = db.prepare(`SELECT * FROM global_views WHERE id = ?`).get(info.lastInsertRowid) as
    | GlobalViewRow
    | undefined;
  ctx.body = deserialize(row!);
});

// 更新全局视图（重命名 / 改 config）
router.patch('/:id', (ctx) => {
  const row = db.prepare(`SELECT * FROM global_views WHERE id = ?`).get(ctx.params.id) as
    | GlobalViewRow
    | undefined;
  if (!row) {
    ctx.status = 404;
    ctx.body = { error: 'not found' };
    return;
  }
  const body = (ctx.request.body ?? {}) as { name?: string; config?: unknown };
  const name = typeof body.name === 'string' ? body.name : row.name;
  const config = body.config !== undefined ? JSON.stringify(body.config) : row.config;
  db.prepare(`UPDATE global_views SET name = ?, config = ?, updated_at = ? WHERE id = ?`).run(
    name,
    config,
    nowISO(),
    ctx.params.id,
  );
  const updated = db.prepare(`SELECT * FROM global_views WHERE id = ?`).get(ctx.params.id) as
    | GlobalViewRow
    | undefined;
  ctx.body = deserialize(updated!);
});

// 删除全局视图
router.delete('/:id', (ctx) => {
  db.prepare(`DELETE FROM global_views WHERE id = ?`).run(ctx.params.id);
  ctx.body = { ok: true };
});

export default router;
