import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { b64, body, enc, fail, id, now, sha256, str, token, unb64, type C, type Env, type Vars } from './util';

export const auth = new Hono<{ Bindings: Env; Variables: Vars }>();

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

const COOKIE = 'pevra_session';
async function startSession(c: C, userId: string) {
  const raw = token();
  await c.env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(raw), userId, new Date(Date.now() + 30 * 864e5).toISOString()).run();
  setCookie(c, COOKIE, raw, { httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 30 * 86400, secure: new URL(c.req.url).protocol === 'https:' });
}
export async function requireAuth(c: C, next: () => Promise<void>) {
  const raw = getCookie(c, COOKIE);
  if (!raw) return fail(c, 'unauthorized', 401);
  const row = await c.env.DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').bind(await sha256(raw), now()).first<{ user_id: string }>();
  if (!row) return fail(c, 'unauthorized', 401);
  c.set('userId', row.user_id);
  await next();
}

auth.post('/register', async (c) => {
  const b = await body(c);
  const company = str(b.company, 120), email = str(b.email, 200).toLowerCase(), password = String(b.password ?? '');
  if (!company || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) return fail(c, 'invalid_input', 400);
  if (await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first()) return fail(c, 'email_taken', 409);
  const userId = id();
  await c.env.DB.prepare('INSERT INTO users (id,company,email,password_hash,created_at) VALUES (?,?,?,?,?)')
    .bind(userId, company, email, await hashPassword(password), now()).run();
  await startSession(c, userId);
  return c.json({ id: userId, company, email }, 201);
});
auth.post('/login', async (c) => {
  const b = await body(c);
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(str(b.email, 200).toLowerCase()).first<any>();
  if (!user || !(await verifyPassword(String(b.password ?? ''), user.password_hash))) return fail(c, 'invalid_credentials', 401);
  await startSession(c, user.id);
  return c.json({ id: user.id, company: user.company, email: user.email });
});
auth.post('/logout', async (c) => {
  const raw = getCookie(c, COOKIE);
  if (raw) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(raw)).run();
  deleteCookie(c, COOKIE, { path: '/' });
  return c.json({ ok: true });
});

export function buildResetEmail(from: string, to: string, link: string): string {
  return [`From: ${from}`, `To: ${to}`, 'Subject: Pevra - redefinir senha', 'Content-Type: text/plain; charset=utf-8', '',
    'Foi recebido um pedido para redefinir a senha da conta Pevra.', `Abra este link em até 1 hora: ${link}`,
    'Se o pedido não foi feito por esta conta, ignore esta mensagem.'].join('\r\n');
}
async function sendSmtp(env: Env, to: string, message: string): Promise<void> {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.SMTP_FROM) throw new Error('smtp_not_configured');
  // @ts-ignore cloudflare:sockets é fornecido pelo runtime do Workers
  const { connect } = await import('cloudflare:sockets');
  const socket = connect({ hostname: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587) }, { secureTransport: 'starttls', allowHalfOpen: false });
  const writer = socket.writable.getWriter(); const reader = socket.readable.getReader(); const dec = new TextDecoder();
  const read = async () => { const { value } = await reader.read(); return value ? dec.decode(value) : ''; };
  const send = async (line: string) => { await writer.write(enc.encode(line + '\r\n')); return read(); };
  await read();
  await send('EHLO pevra'); await send('AUTH LOGIN');
  await send(btoa(env.SMTP_USER)); await send(btoa(env.SMTP_PASS));
  await send(`MAIL FROM:<${env.SMTP_FROM}>`); await send(`RCPT TO:<${to}>`); await send('DATA');
  await writer.write(enc.encode(message + '\r\n.\r\n')); await read();
  await send('QUIT'); await writer.close();
}
auth.post('/forgot', async (c) => {
  const b = await body(c);
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(str(b.email, 200).toLowerCase()).first<any>();
  if (!c.env.SMTP_HOST) return fail(c, 'smtp_not_configured', 503);
  if (!user) return c.json({ ok: true });
  const raw = token();
  await c.env.DB.prepare('INSERT INTO reset_tokens (token_hash,user_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(raw), user.id, new Date(Date.now() + 36e5).toISOString()).run();
  const link = `${c.env.APP_URL || new URL(c.req.url).origin}/?reset=${raw}`;
  try { await sendSmtp(c.env, user.email, buildResetEmail(c.env.SMTP_FROM || '', user.email, link)); }
  catch { return fail(c, 'smtp_failed', 502); }
  return c.json({ ok: true });
});
auth.post('/reset', async (c) => {
  const b = await body(c);
  if (String(b.password ?? '').length < 8) return fail(c, 'invalid_input', 400);
  const row = await c.env.DB.prepare('SELECT * FROM reset_tokens WHERE token_hash=? AND expires_at>? AND used_at IS NULL')
    .bind(await sha256(str(b.token, 200)), now()).first<any>();
  if (!row) return fail(c, 'invalid_token', 400);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(String(b.password)), row.user_id),
    c.env.DB.prepare('UPDATE reset_tokens SET used_at=? WHERE token_hash=?').bind(now(), row.token_hash),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(row.user_id),
  ]);
  return c.json({ ok: true });
});

/** Troca de senha logada: exige a senha atual e encerra as outras sessões. */
export async function changePassword(c: C) {
  const b = await body(c);
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE id=?').bind(c.get('userId')).first<any>();
  if (String(b.new_password ?? '').length < 8) return fail(c, 'invalid_input', 400);
  if (!user || !(await verifyPassword(String(b.password ?? ''), user.password_hash))) return fail(c, 'invalid_credentials', 401);
  await c.env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(String(b.new_password)), user.id).run();
  return c.json({ ok: true });
}
