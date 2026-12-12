import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { chargeState, contractNumber, derivedStatus, overlaps, rentalDays, splitInstallments, validatePhoto, PHOTO_MAX_BYTES } from '../lib/domain';

type Env = {
  DB: D1Database; ASSETS: Fetcher; PHOTOS?: R2Bucket; APP_URL?: string;
  MP_ACCESS_TOKEN?: string; MP_WEBHOOK_SECRET?: string;
  STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string;
  SMTP_HOST?: string; SMTP_PORT?: string; SMTP_USER?: string; SMTP_PASS?: string; SMTP_FROM?: string;
};
type Vars = { userId: string };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function sha256(text: string): Promise<string> {
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}
async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, iter, salt, expected] = stored.split('$');
  if (!iter || !salt || !expected) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: Number(iter), hash: 'SHA-256' }, key, 256);
  return b64(bits) === expected;
}
const token = () => b64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

async function startSession(c: any, userId: string) {
  const raw = token();
  await c.env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(raw), userId, new Date(Date.now() + 30 * 864e5).toISOString()).run();
  setCookie(c, 'pevra_session', raw, { httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 30 * 86400, secure: new URL(c.req.url).protocol === 'https:' });
}
async function requireAuth(c: any, next: any) {
  const raw = getCookie(c, 'pevra_session');
  if (!raw) return c.json({ error: 'unauthorized' }, 401);
  const row = await c.env.DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').bind(await sha256(raw), now()).first();
  if (!row) return c.json({ error: 'unauthorized' }, 401);
  c.set('userId', row.user_id);
  await next();
}
const body = async (c: any) => { try { return await c.req.json(); } catch { return {}; } };
const str = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const cents = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));

app.get('/api/health', (c) => c.json({ ok: true, app: 'pevra' }));

app.post('/api/auth/register', async (c) => {
  const b = await body(c);
  const company = str(b.company, 120), email = str(b.email, 200).toLowerCase(), password = String(b.password ?? '');
  if (!company || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) return c.json({ error: 'invalid_input' }, 400);
  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
  if (exists) return c.json({ error: 'email_taken' }, 409);
  const userId = id();
  await c.env.DB.prepare('INSERT INTO users (id,company,email,password_hash,created_at) VALUES (?,?,?,?,?)')
    .bind(userId, company, email, await hashPassword(password), now()).run();
  await startSession(c, userId);
  return c.json({ id: userId, company, email }, 201);
});
app.post('/api/auth/login', async (c) => {
  const b = await body(c);
  const user: any = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(str(b.email, 200).toLowerCase()).first();
  if (!user || !(await verifyPassword(String(b.password ?? ''), user.password_hash))) return c.json({ error: 'invalid_credentials' }, 401);
  await startSession(c, user.id);
  return c.json({ id: user.id, company: user.company, email: user.email });
});
app.post('/api/auth/logout', async (c) => {
  const raw = getCookie(c, 'pevra_session');
  if (raw) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(raw)).run();
  deleteCookie(c, 'pevra_session', { path: '/' });
  return c.json({ ok: true });
});

export function buildResetEmail(from: string, to: string, link: string): string {
  return [`From: ${from}`, `To: ${to}`, 'Subject: Pevra - redefinir minha senha', 'Content-Type: text/plain; charset=utf-8', '',
    'Recebi um pedido para redefinir a senha da sua conta Pevra.', `Abra este link em até 1 hora: ${link}`,
    'Se não foi você, ignore esta mensagem.'].join('\r\n');
}
async function sendSmtp(env: Env, to: string, message: string): Promise<void> {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.SMTP_FROM) throw new Error('smtp_not_configured');
  // @ts-ignore cloudflare:sockets is provided by the Workers runtime
  const { connect } = await import('cloudflare:sockets');
  const socket = connect({ hostname: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587) }, { secureTransport: 'starttls', allowHalfOpen: false });
  const writer = socket.writable.getWriter(); const reader = socket.readable.getReader(); const dec = new TextDecoder();
  const read = async () => { const { value } = await reader.read(); return value ? dec.decode(value) : ''; };
  const send = async (line: string) => { await writer.write(enc.encode(line + '\r\n')); return read(); };
  await read();
  await send(`EHLO pevra`); await send('AUTH LOGIN');
  await send(btoa(env.SMTP_USER)); await send(btoa(env.SMTP_PASS));
  await send(`MAIL FROM:<${env.SMTP_FROM}>`); await send(`RCPT TO:<${to}>`); await send('DATA');
  await writer.write(enc.encode(message + '\r\n.\r\n')); await read();
  await send('QUIT'); await writer.close();
}
app.post('/api/auth/forgot', async (c) => {
  const b = await body(c);
  const user: any = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(str(b.email, 200).toLowerCase()).first();
  if (!user) return c.json({ ok: true });
  if (!c.env.SMTP_HOST) return c.json({ error: 'smtp_not_configured' }, 503);
  const raw = token();
  await c.env.DB.prepare('INSERT INTO reset_tokens (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(raw), user.id, new Date(Date.now() + 36e5).toISOString()).run();
  const link = `${c.env.APP_URL || new URL(c.req.url).origin}/?reset=${raw}`;
  try { await sendSmtp(c.env, user.email, buildResetEmail(c.env.SMTP_FROM || '', user.email, link)); }
  catch { return c.json({ error: 'smtp_failed' }, 502); }
  return c.json({ ok: true });
});
app.post('/api/auth/reset', async (c) => {
  const b = await body(c);
  if (String(b.password ?? '').length < 8) return c.json({ error: 'invalid_input' }, 400);
  const row: any = await c.env.DB.prepare('SELECT * FROM reset_tokens WHERE token_hash=? AND expires_at>? AND used_at IS NULL')
    .bind(await sha256(str(b.token, 200)), now()).first();
  if (!row) return c.json({ error: 'invalid_token' }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(String(b.password)), row.user_id),
    c.env.DB.prepare('UPDATE reset_tokens SET used_at=? WHERE token_hash=?').bind(now(), row.token_hash),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(row.user_id),
  ]);
  return c.json({ ok: true });
});

app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/auth/') || c.req.path === '/api/health' || c.req.path.startsWith('/api/webhooks/')) return next();
  return requireAuth(c, next);
});
app.get('/api/me', async (c) => {
  const user: any = await c.env.DB.prepare('SELECT id,company,email FROM users WHERE id=?').bind(c.get('userId')).first();
  return c.json(user);
});

app.get('/api/dashboard', async (c) => {
  const uid = c.get('userId');
  const equipment: any[] = (await c.env.DB.prepare('SELECT * FROM equipment WHERE user_id=? ORDER BY name').bind(uid).all()).results;
  const reservations: any[] = (await c.env.DB.prepare(
    `SELECT r.*, e.name equipment_name, e.photo_key equipment_photo_key, cu.name customer_name FROM reservations r
     JOIN equipment e ON e.id=r.equipment_id JOIN customers cu ON cu.id=r.customer_id
     WHERE r.user_id=? ORDER BY r.starts_at`).bind(uid).all()).results;
  const charges: any[] = (await c.env.DB.prepare(
    `SELECT ch.*, COALESCE(SUM(p.amount_cents),0) paid_cents FROM charges ch
     LEFT JOIN payments p ON p.charge_id=ch.id AND p.status='confirmado'
     WHERE ch.user_id=? GROUP BY ch.id ORDER BY ch.created_at DESC`).bind(uid).all()).results;
  const activeByEquipment = new Map<string, any>();
  for (const r of reservations) if (['reservada', 'retirada'].includes(r.status)) activeByEquipment.set(r.equipment_id, r);
  return c.json({
    equipment: equipment.map((e) => ({ ...e, photo_url: e.photo_key ? `/api/equipment/${e.id}/photo` : null, status: derivedStatus(e.status, activeByEquipment.get(e.id) || null) })),
    reservations: reservations.map((r) => ({ ...r, equipment_photo_url: r.equipment_photo_key ? `/api/equipment/${r.equipment_id}/photo` : null })),
    charges: charges.map((ch) => ({ ...ch, state: chargeState(ch.total_cents, ch.paid_cents), parts: splitInstallments(ch.total_cents, ch.installments) })),
    providers: { mercadoPago: Boolean(c.env.MP_ACCESS_TOKEN), stripe: Boolean(c.env.STRIPE_SECRET_KEY) },
  });
});

app.post('/api/equipment', async (c) => {
  const b = await body(c); const name = str(b.name, 160);
  if (!name || cents(b.daily_cents) <= 0) return c.json({ error: 'invalid_input' }, 400);
  const row = { id: id(), user_id: c.get('userId'), name, category: str(b.category, 80) || 'geral', serial: str(b.serial, 80),
    daily_cents: cents(b.daily_cents), deposit_cents: cents(b.deposit_cents), status: b.status === 'oficina' ? 'oficina' : 'galpao', notes: str(b.notes, 500), created_at: now() };
  await c.env.DB.prepare('INSERT INTO equipment (id,user_id,name,category,serial,daily_cents,deposit_cents,status,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .bind(row.id, row.user_id, row.name, row.category, row.serial, row.daily_cents, row.deposit_cents, row.status, row.notes, row.created_at).run();
  return c.json(row, 201);
});
app.patch('/api/equipment/:id', async (c) => {
  const b = await body(c); const uid = c.get('userId'); const eid = c.req.param('id');
  const current: any = await c.env.DB.prepare('SELECT * FROM equipment WHERE id=? AND user_id=?').bind(eid, uid).first();
  if (!current) return c.json({ error: 'not_found' }, 404);
  const name = b.name !== undefined ? str(b.name, 160) : current.name;
  const daily = b.daily_cents !== undefined ? cents(b.daily_cents) : current.daily_cents;
  if (!name || daily <= 0) return c.json({ error: 'invalid_input' }, 400);
  await c.env.DB.prepare(`UPDATE equipment SET name=?, category=?, serial=?, daily_cents=?, deposit_cents=?, status=?, notes=? WHERE id=? AND user_id=?`)
    .bind(name,
      b.category !== undefined ? str(b.category, 80) || 'geral' : current.category,
      b.serial !== undefined ? str(b.serial, 80) : current.serial,
      daily,
      b.deposit_cents !== undefined ? cents(b.deposit_cents) : current.deposit_cents,
      b.status !== undefined ? (b.status === 'oficina' ? 'oficina' : 'galpao') : current.status,
      b.notes !== undefined ? str(b.notes, 500) : current.notes,
      eid, uid).run();
  return c.json({ ok: true });
});

// Foto do equipamento: R2 pelo binding PHOTOS. Sem binding (produção mal
// configurada) responde erro claro — nunca grava em lugar improvisado.
// Em desenvolvimento, `wrangler dev --local` simula o R2 localmente.
async function ownedEquipment(c: any) {
  return c.env.DB.prepare('SELECT * FROM equipment WHERE id=? AND user_id=?').bind(c.req.param('id'), c.get('userId')).first();
}
app.post('/api/equipment/:id/photo', async (c) => {
  const eq: any = await ownedEquipment(c);
  if (!eq) return c.json({ error: 'not_found' }, 404);
  if (!c.env.PHOTOS) return c.json({ error: 'photo_storage_not_configured' }, 503);
  const form = await c.req.formData().catch(() => null);
  const file = form?.get('photo');
  if (!(file instanceof File)) return c.json({ error: 'photo_empty' }, 400);
  if (file.size > PHOTO_MAX_BYTES) return c.json({ error: 'photo_too_large' }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let kind;
  try { kind = validatePhoto(bytes); }
  catch (e: any) { return c.json({ error: e.message }, e.message === 'photo_too_large' ? 413 : 400); }
  const key = `equipment/${eq.id}/${crypto.randomUUID()}.${kind.ext}`;
  await c.env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: kind.contentType } });
  if (eq.photo_key) await c.env.PHOTOS.delete(eq.photo_key).catch(() => {});
  await c.env.DB.prepare('UPDATE equipment SET photo_key=?, photo_type=? WHERE id=?').bind(key, kind.contentType, eq.id).run();
  return c.json({ ok: true, photo_url: `/api/equipment/${eq.id}/photo` });
});
app.delete('/api/equipment/:id/photo', async (c) => {
  const eq: any = await ownedEquipment(c);
  if (!eq) return c.json({ error: 'not_found' }, 404);
  if (eq.photo_key && c.env.PHOTOS) await c.env.PHOTOS.delete(eq.photo_key).catch(() => {});
  await c.env.DB.prepare('UPDATE equipment SET photo_key=NULL, photo_type=NULL WHERE id=?').bind(eq.id).run();
  return c.json({ ok: true });
});
app.get('/api/equipment/:id/photo', async (c) => {
  const eq: any = await ownedEquipment(c);
  if (!eq?.photo_key) return c.json({ error: 'not_found' }, 404);
  if (!c.env.PHOTOS) return c.json({ error: 'photo_storage_not_configured' }, 503);
  const object = await c.env.PHOTOS.get(eq.photo_key);
  if (!object) return c.json({ error: 'not_found' }, 404);
  return new Response(object.body, { headers: {
    'Content-Type': eq.photo_type || object.httpMetadata?.contentType || 'application/octet-stream',
    'Cache-Control': 'private, max-age=300',
  } });
});
app.post('/api/customers', async (c) => {
  const b = await body(c); const name = str(b.name, 160);
  if (!name) return c.json({ error: 'invalid_input' }, 400);
  const row = { id: id(), user_id: c.get('userId'), name, document: str(b.document, 40), email: str(b.email, 200), phone: str(b.phone, 40), address: str(b.address, 300), created_at: now() };
  await c.env.DB.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?)')
    .bind(row.id, row.user_id, row.name, row.document, row.email, row.phone, row.address, row.created_at).run();
  return c.json(row, 201);
});
app.get('/api/customers', async (c) => c.json((await c.env.DB.prepare('SELECT * FROM customers WHERE user_id=? ORDER BY name').bind(c.get('userId')).all()).results));

app.post('/api/reservations', async (c) => {
  const b = await body(c); const uid = c.get('userId');
  const eq: any = await c.env.DB.prepare('SELECT * FROM equipment WHERE id=? AND user_id=?').bind(str(b.equipment_id, 80), uid).first();
  const cu: any = await c.env.DB.prepare('SELECT * FROM customers WHERE id=? AND user_id=?').bind(str(b.customer_id, 80), uid).first();
  if (!eq || !cu) return c.json({ error: 'not_found' }, 404);
  if (eq.status === 'oficina') return c.json({ error: 'equipment_in_workshop' }, 409);
  let days: number;
  try { days = rentalDays(str(b.starts_at, 40), str(b.ends_at, 40)); } catch { return c.json({ error: 'invalid_period' }, 400); }
  const actives: any[] = (await c.env.DB.prepare(
    "SELECT * FROM reservations WHERE equipment_id=? AND status IN ('reservada','retirada')").bind(eq.id).all()).results;
  if (actives.some((r) => overlaps(b.starts_at, b.ends_at, r.starts_at, r.ends_at))) return c.json({ error: 'equipment_unavailable' }, 409);
  const installments = Number(b.installments || 1);
  try { splitInstallments(100, installments); } catch { return c.json({ error: 'invalid_installments' }, 400); }
  const total = days * eq.daily_cents;
  const rid = id(); const number = contractNumber(new Date(), rid.replaceAll('-', ''));
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO reservations VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(rid, uid, eq.id, cu.id, b.starts_at, b.ends_at, 'reservada', total, eq.deposit_cents, number, now()),
    c.env.DB.prepare('INSERT INTO charges VALUES (?,?,?,?,?,?,?,?)')
      .bind(id(), uid, rid, `Locação ${eq.name} · ${number}`, total + eq.deposit_cents, installments, 'aberta', now()),
  ]);
  return c.json({ id: rid, contract_number: number, total_cents: total, deposit_cents: eq.deposit_cents, days }, 201);
});
app.post('/api/reservations/:id/checkout', async (c) => {
  const r = await c.env.DB.prepare("UPDATE reservations SET status='retirada' WHERE id=? AND user_id=? AND status='reservada'")
    .bind(c.req.param('id'), c.get('userId')).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'invalid_state' }, 409);
});
app.post('/api/reservations/:id/cancel', async (c) => {
  const r = await c.env.DB.prepare("UPDATE reservations SET status='cancelada' WHERE id=? AND user_id=? AND status='reservada'")
    .bind(c.req.param('id'), c.get('userId')).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'invalid_state' }, 409);
});
app.post('/api/reservations/:id/return', async (c) => {
  const b = await body(c); const uid = c.get('userId');
  const res: any = await c.env.DB.prepare('SELECT * FROM reservations WHERE id=? AND user_id=?').bind(c.req.param('id'), uid).first();
  if (!res || res.status !== 'retirada') return c.json({ error: 'invalid_state' }, 409);
  const condition = ['ok', 'avaria', 'oficina'].includes(b.condition) ? b.condition : 'ok';
  const damage = cents(b.damage_cents);
  const stmts = [
    c.env.DB.prepare("UPDATE reservations SET status='devolvida' WHERE id=?").bind(res.id),
    c.env.DB.prepare('INSERT INTO inspections VALUES (?,?,?,?,?,?,?)').bind(id(), uid, res.id, condition, damage, str(b.notes, 500), now()),
    c.env.DB.prepare('UPDATE equipment SET status=? WHERE id=?').bind(condition === 'ok' ? 'galpao' : 'oficina', res.equipment_id),
  ];
  if (damage > 0) stmts.push(c.env.DB.prepare('INSERT INTO charges VALUES (?,?,?,?,?,?,?,?)')
    .bind(id(), uid, res.id, `Avaria na devolução · ${res.contract_number}`, damage, 1, 'aberta', now()));
  await c.env.DB.batch(stmts);
  return c.json({ ok: true, damage_cents: damage });
});

async function chargeWithPaid(c: any, chargeId: string) {
  return c.env.DB.prepare(
    `SELECT ch.*, COALESCE(SUM(p.amount_cents),0) paid_cents FROM charges ch
     LEFT JOIN payments p ON p.charge_id=ch.id AND p.status='confirmado'
     WHERE ch.id=? AND ch.user_id=? GROUP BY ch.id`).bind(chargeId, c.get('userId')).first();
}
app.post('/api/charges/:id/payments', async (c) => {
  const b = await body(c); const ch: any = await chargeWithPaid(c, c.req.param('id'));
  if (!ch) return c.json({ error: 'not_found' }, 404);
  const amount = cents(b.amount_cents);
  if (amount <= 0 || amount > ch.total_cents - ch.paid_cents) return c.json({ error: 'invalid_amount' }, 400);
  await c.env.DB.prepare('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id(), c.get('userId'), ch.id, amount, str(b.method, 30) || 'pix', 'manual', '', 'confirmado', now()).run();
  return c.json({ ok: true, state: chargeState(ch.total_cents, ch.paid_cents + amount) }, 201);
});
app.post('/api/charges/:id/checkout', async (c) => {
  const b = await body(c); const ch: any = await chargeWithPaid(c, c.req.param('id'));
  if (!ch) return c.json({ error: 'not_found' }, 404);
  const remaining = ch.total_cents - ch.paid_cents;
  const amount = b.amount_cents ? cents(b.amount_cents) : remaining;
  if (amount <= 0 || amount > remaining) return c.json({ error: 'invalid_amount' }, 400);
  const origin = c.env.APP_URL || new URL(c.req.url).origin;
  const provider = b.provider === 'stripe' ? 'stripe' : 'mercadopago';
  if (provider === 'mercadopago') {
    if (!c.env.MP_ACCESS_TOKEN) return c.json({ error: 'provider_not_configured', provider }, 503);
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST', headers: { Authorization: `Bearer ${c.env.MP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ title: ch.label, quantity: 1, unit_price: amount / 100, currency_id: 'BRL' }],
        external_reference: ch.id, notification_url: `${origin}/api/webhooks/mercadopago`,
        payment_methods: { installments: Math.min(12, Math.max(1, ch.installments)) },
        back_urls: { success: origin, failure: origin, pending: origin } }),
    });
    const data: any = await r.json().catch(() => ({}));
    if (!r.ok || !data.init_point) return c.json({ error: 'provider_failed' }, 502);
    return c.json({ url: data.init_point, provider });
  }
  if (!c.env.STRIPE_SECRET_KEY) return c.json({ error: 'provider_not_configured', provider }, 503);
  const form = new URLSearchParams({ mode: 'payment', success_url: origin, cancel_url: origin,
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'brl',
    'line_items[0][price_data][unit_amount]': String(amount),
    'line_items[0][price_data][product_data][name]': ch.label, 'metadata[charge_id]': ch.id });
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST', headers: { Authorization: `Bearer ${c.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok || !data.url) return c.json({ error: 'provider_failed' }, 502);
  return c.json({ url: data.url, provider });
});

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payload)));
  return [...sig].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function recordProviderPayment(c: any, chargeId: string, amount: number, provider: string, ref: string) {
  const ch: any = await c.env.DB.prepare('SELECT * FROM charges WHERE id=?').bind(chargeId).first();
  if (!ch || amount <= 0) return false;
  const dup = await c.env.DB.prepare('SELECT id FROM payments WHERE provider=? AND provider_ref=?').bind(provider, ref).first();
  if (dup) return true;
  await c.env.DB.prepare('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id(), ch.user_id, ch.id, amount, 'cartao', provider, ref, 'confirmado', now()).run();
  return true;
}
app.post('/api/webhooks/stripe', async (c) => {
  if (!c.env.STRIPE_WEBHOOK_SECRET) return c.json({ error: 'not_configured' }, 503);
  const payload = await c.req.text();
  const header = c.req.header('stripe-signature') || '';
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  if (!parts.t || !parts.v1 || (await hmacHex(c.env.STRIPE_WEBHOOK_SECRET, `${parts.t}.${payload}`)) !== parts.v1)
    return c.json({ error: 'bad_signature' }, 400);
  const event = JSON.parse(payload);
  if (event.type === 'checkout.session.completed') {
    const s = event.data.object;
    await recordProviderPayment(c, s.metadata?.charge_id, Number(s.amount_total || 0), 'stripe', s.id);
  }
  return c.json({ received: true });
});
app.post('/api/webhooks/mercadopago', async (c) => {
  if (!c.env.MP_WEBHOOK_SECRET || !c.env.MP_ACCESS_TOKEN) return c.json({ error: 'not_configured' }, 503);
  const payload = await c.req.text();
  const sig = c.req.header('x-signature') || '';
  const parts = Object.fromEntries(sig.split(',').map((p) => p.trim().split('=')));
  const dataId = new URL(c.req.url).searchParams.get('data.id') || JSON.parse(payload || '{}')?.data?.id;
  const manifest = `id:${dataId};request-id:${c.req.header('x-request-id') || ''};ts:${parts.ts};`;
  if (!parts.v1 || (await hmacHex(c.env.MP_WEBHOOK_SECRET, manifest)) !== parts.v1) return c.json({ error: 'bad_signature' }, 400);
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, { headers: { Authorization: `Bearer ${c.env.MP_ACCESS_TOKEN}` } });
  const payment: any = await r.json().catch(() => ({}));
  if (r.ok && payment.status === 'approved')
    await recordProviderPayment(c, payment.external_reference, Math.round(Number(payment.transaction_amount || 0) * 100), 'mercadopago', String(payment.id));
  return c.json({ received: true });
});

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));
export default app;
