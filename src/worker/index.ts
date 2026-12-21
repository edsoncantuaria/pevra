import { Hono } from 'hono';
import { auth, changePassword, requireAuth } from './auth';
import { billing, webhooks } from './billing';
import { catalog } from './catalog';
import { overview } from './overview';
import { rentals } from './rentals';
import { fail, type Env, type Vars } from './util';

export { buildResetEmail } from './auth';

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.get('/api/health', (c) => c.json({ ok: true, app: 'pevra' }));
app.route('/api/auth', auth);
app.route('/api/webhooks', webhooks);
app.use('/api/*', async (c, next) => (c.req.path === '/api/health' ? next() : requireAuth(c, next)));
app.post('/api/account/password', changePassword);
app.route('/api', overview);
app.route('/api', catalog);
app.route('/api', rentals);
app.route('/api', billing);
app.all('/api/*', (c) => fail(c, 'not_found', 404));

export default app;
