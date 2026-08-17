import Koa from 'koa';
import cors from '@koa/cors';
import bodyParser from '@koa/bodyparser';
import { initSchema } from './db.js';
import datasetsRouter from './routes/datasets.js';
import viewsRouter from './routes/views.js';
import globalViewsRouter from './routes/globalViews.js';

initSchema();

const app = new Koa();
const PORT = Number(process.env.PORT) || 4000;
const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '25mb';

app.use(cors());
app.use(bodyParser({ jsonLimit: JSON_BODY_LIMIT }));

app.use(datasetsRouter.routes()).use(datasetsRouter.allowedMethods());
app.use(viewsRouter.routes()).use(viewsRouter.allowedMethods());
app.use(globalViewsRouter.routes()).use(globalViewsRouter.allowedMethods());

app.use(async (ctx) => {
  if (ctx.path === '/api/health') {
    ctx.body = { ok: true, ts: Date.now() };
  }
});

app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
});
