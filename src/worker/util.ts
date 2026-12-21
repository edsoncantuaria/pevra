import type { Context } from 'hono';

export type Env = {
  DB: D1Database; ASSETS: Fetcher; PHOTOS?: R2Bucket; APP_URL?: string;
  MP_ACCESS_TOKEN?: string; MP_WEBHOOK_SECRET?: string;
  STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string;
  SMTP_HOST?: string; SMTP_PORT?: string; SMTP_USER?: string; SMTP_PASS?: string; SMTP_FROM?: string;
};
export type Vars = { userId: string };
export type C = Context<{ Bindings: Env; Variables: Vars }>;

export const now = () => new Date().toISOString();
export const id = () => crypto.randomUUID();
export const enc = new TextEncoder();
export const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
export const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const token = () => b64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

export async function sha256(text: string): Promise<string> {
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}
export async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payload)));
  return [...sig].map((x) => x.toString(16).padStart(2, '0')).join('');
}
/** Comparação em tempo constante para assinaturas. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export const body = async (c: C): Promise<Record<string, any>> => { try { return await c.req.json(); } catch { return {}; } };
export const str = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
export const cents = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
export const fail = (c: C, error: string, status: 400 | 401 | 404 | 409 | 413 | 502 | 503) => c.json({ error }, status);
