import Router from '@koa/router';
import { db, nowISO, type DatasetRow } from '../db.js';
import { parseMarkdownTable, type Column } from '../services/markdown.js';

const router = new Router({ prefix: '/api/datasets' });

function deserialize(row: DatasetRow) {
  return {
    id: row.id,
    name: row.name,
    raw_markdown: row.raw_markdown,
    columns: JSON.parse(row.columns) as Column[],
    rows: JSON.parse(row.rows) as Record<string, string>[],
    row_count: row.row_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// 列表（不含 rows/columns 明细，轻量）
router.get('/', (ctx) => {
  ctx.body = db
    .prepare(
      `SELECT id, name, row_count, created_at, updated_at FROM datasets ORDER BY id DESC`,
    )
    .all();
});

// 详情
router.get('/:id', (ctx) => {
  const row = db.prepare(`SELECT * FROM datasets WHERE id = ?`).get(ctx.params.id) as
    | DatasetRow
    | undefined;
  if (!row) {
    ctx.status = 404;
    ctx.body = { error: 'not found' };
    return;
  }
  ctx.body = deserialize(row);
});

// 创建：提交 markdown 文本 → 解析 + 推断类型 → 入库
router.post('/', (ctx) => {
  const body = (ctx.request.body ?? {}) as { name?: string; markdown?: string };
  const markdown = body.markdown;
  if (!markdown || typeof markdown !== 'string') {
    ctx.status = 400;
    ctx.body = { error: 'markdown required' };
    return;
  }
  let parsed;
  try {
    parsed = parseMarkdownTable(markdown);
  } catch (e) {
    ctx.status = 400;
    ctx.body = { error: (e as Error).message };
    return;
  }
  const ts = nowISO();
  const name = body.name?.trim() || `数据集 ${ts.slice(0, 19).replace('T', ' ')}`;
  const info = db
    .prepare(
      `INSERT INTO datasets (name, raw_markdown, columns, rows, row_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      name,
      markdown,
      JSON.stringify(parsed.columns),
      JSON.stringify(parsed.rows),
      parsed.rowCount,
      ts,
      ts,
    );
  const row = db.prepare(`SELECT * FROM datasets WHERE id = ?`).get(info.lastInsertRowid) as
    | DatasetRow
    | undefined;
  ctx.body = deserialize(row!);
});

// 更新：改名 / 整体替换 columns（含列类型、千分位开关的修改）
router.patch('/:id', (ctx) => {
  const row = db.prepare(`SELECT * FROM datasets WHERE id = ?`).get(ctx.params.id) as
    | DatasetRow
    | undefined;
  if (!row) {
    ctx.status = 404;
    ctx.body = { error: 'not found' };
    return;
  }
  const body = (ctx.request.body ?? {}) as {
    name?: string;
    columns?: Column[];
  };
  const name = typeof body.name === 'string' ? body.name : row.name;
  const columns = Array.isArray(body.columns) ? body.columns : JSON.parse(row.columns);
  db.prepare(`UPDATE datasets SET name = ?, columns = ?, updated_at = ? WHERE id = ?`).run(
    name,
    JSON.stringify(columns),
    nowISO(),
    ctx.params.id,
  );
  const updated = db.prepare(`SELECT * FROM datasets WHERE id = ?`).get(ctx.params.id) as
    | DatasetRow
    | undefined;
  ctx.body = deserialize(updated!);
});

// 删除（views 因 FK CASCADE 一并删除）
router.delete('/:id', (ctx) => {
  db.prepare(`DELETE FROM datasets WHERE id = ?`).run(ctx.params.id);
  ctx.body = { ok: true };
});

export default router;
