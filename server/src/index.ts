import Koa from 'koa';
import cors from '@koa/cors';

const app = new Koa();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());

// 健康检查（阶段1 占位，阶段2 起接入 router）
app.use(async (ctx) => {
  if (ctx.path === '/api/health') {
    ctx.body = { ok: true, ts: Date.now() };
    return;
  }
  ctx.body = { ok: true, msg: 'markdown2tableview api' };
});

app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
});
