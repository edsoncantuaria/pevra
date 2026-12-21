import { Hono } from 'hono';
import { chargeState, receiptNumber, refundDue } from '../lib/domain';
import { body, cents, fail, hmacHex, id, now, safeEqual, str, type C, type Env, type Vars } from './util';

export const billing = new Hono<{ Bindings: Env; Variables: Vars }>();
export const webhooks = new Hono<{ Bindings: Env; Variables: Vars }>();

const METHODS = ['pix', 'cartao', 'dinheiro', 'transferencia'];

export async function chargeWithTotals(c: C, chargeId: string) {
  return c.env.DB.prepare(
    `SELECT ch.*, COALESCE((SELECT SUM(amount_cents) FROM payments WHERE charge_id=ch.id AND status='confirmado'),0) paid_cents,
            COALESCE((SELECT SUM(amount_cents) FROM refunds WHERE charge_id=ch.id),0) refunded_cents
     FROM charges ch WHERE ch.id=? AND ch.user_id=?`).bind(chargeId, c.get('userId')).first<any>();
}
export const summarizeCharge = (ch: any) => ({
  ...ch, state: chargeState(ch.total_cents, ch.paid_cents, ch.status === 'cancelada'),
  refund_due_cents: refundDue(ch.total_cents, ch.paid_cents, ch.refunded_cents, ch.status === 'cancelada'),
});

billing.post('/charges/:id/payments', async (c) => {
  const b = await body(c); const ch = await chargeWithTotals(c, c.req.param('id'));
  if (!ch) return fail(c, 'not_found', 404);
  if (ch.status === 'cancelada') return fail(c, 'charge_cancelled', 409);
  const amount = cents(b.amount_cents);
  if (amount <= 0 || amount > ch.total_cents - ch.paid_cents) return fail(c, 'invalid_amount', 400);
  const method = METHODS.includes(b.method) ? b.method : 'pix';
  const pid = id();
  await c.env.DB.prepare('INSERT INTO payments (id,user_id,charge_id,amount_cents,method,provider,provider_ref,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(pid, c.get('userId'), ch.id, amount, method, 'manual', '', 'confirmado', now()).run();
  return c.json({ ok: true, payment_id: pid, state: chargeState(ch.total_cents, ch.paid_cents + amount) }, 201);
});

// Estorno registrado manualmente (o dinheiro sai fora do sistema); limitado ao valor devido.
billing.post('/charges/:id/refunds', async (c) => {
  const b = await body(c); const ch = await chargeWithTotals(c, c.req.param('id'));
  if (!ch) return fail(c, 'not_found', 404);
  const due = summarizeCharge(ch).refund_due_cents;
  const amount = cents(b.amount_cents);
  if (amount <= 0 || amount > due) return fail(c, 'invalid_amount', 400);
  await c.env.DB.prepare('INSERT INTO refunds (id,user_id,charge_id,amount_cents,method,note,created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(id(), c.get('userId'), ch.id, amount, METHODS.includes(b.method) ? b.method : 'pix', str(b.note, 200), now()).run();
  return c.json({ ok: true }, 201);
});

billing.get('/payments/:id/receipt', async (c) => {
  const p = await c.env.DB.prepare(
    `SELECT p.*, ch.label, ch.total_cents charge_total, r.contract_number, cu.name customer_name, cu.document customer_document, u.company
     FROM payments p JOIN charges ch ON ch.id=p.charge_id JOIN reservations r ON r.id=ch.reservation_id
     JOIN customers cu ON cu.id=r.customer_id JOIN users u ON u.id=p.user_id
     WHERE p.id=? AND p.user_id=? AND p.status='confirmado'`).bind(c.req.param('id'), c.get('userId')).first<any>();
  if (!p) return fail(c, 'not_found', 404);
  const paidBefore = await c.env.DB.prepare("SELECT COALESCE(SUM(amount_cents),0) v FROM payments WHERE charge_id=? AND status='confirmado' AND (created_at<? OR (created_at=? AND id<=?))")
    .bind(p.charge_id, p.created_at, p.created_at, p.id).first<any>();
  return c.json({ number: receiptNumber(new Date(p.created_at), p.id), company: p.company, customer: p.customer_name, document: p.customer_document,
    contract: p.contract_number, label: p.label, amount_cents: p.amount_cents, method: p.method, provider: p.provider, paid_at: p.created_at,
    paid_total_cents: paidBefore?.v ?? p.amount_cents, charge_total_cents: p.charge_total });
});

billing.post('/charges/:id/checkout', async (c) => {
  const b = await body(c); const ch = await chargeWithTotals(c, c.req.param('id'));
  if (!ch) return fail(c, 'not_found', 404);
  if (ch.status === 'cancelada') return fail(c, 'charge_cancelled', 409);
  const remaining = ch.total_cents - ch.paid_cents;
  const amount = b.amount_cents ? cents(b.amount_cents) : remaining;
  if (amount <= 0 || amount > remaining) return fail(c, 'invalid_amount', 400);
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
    if (!r.ok || !data.init_point) return fail(c, 'provider_failed', 502);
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
  if (!r.ok || !data.url) return fail(c, 'provider_failed', 502);
  return c.json({ url: data.url, provider });
});

/** Webhook idempotente: índice único (provider, provider_ref) + checagem prévia; ignora cobrança cancelada. */
async function recordProviderPayment(c: C, chargeId: string, amount: number, provider: string, ref: string) {
  const ch = await c.env.DB.prepare('SELECT * FROM charges WHERE id=?').bind(chargeId).first<any>();
  if (!ch || ch.status === 'cancelada' || amount <= 0 || !ref) return;
  if (await c.env.DB.prepare('SELECT id FROM payments WHERE provider=? AND provider_ref=?').bind(provider, ref).first()) return;
  await c.env.DB.prepare('INSERT OR IGNORE INTO payments (id,user_id,charge_id,amount_cents,method,provider,provider_ref,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id(), ch.user_id, ch.id, amount, 'cartao', provider, ref, 'confirmado', now()).run();
}
webhooks.post('/stripe', async (c) => {
  if (!c.env.STRIPE_WEBHOOK_SECRET) return fail(c, 'not_configured', 503);
  const payload = await c.req.text();
  const parts = Object.fromEntries((c.req.header('stripe-signature') || '').split(',').map((p) => p.trim().split('=')));
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
  if (!parts.t || !parts.v1 || !fresh || !safeEqual(await hmacHex(c.env.STRIPE_WEBHOOK_SECRET, `${parts.t}.${payload}`), parts.v1)) return fail(c, 'bad_signature', 400);
  const event = JSON.parse(payload);
  if (event.type === 'checkout.session.completed') {
    const s = event.data.object;
    await recordProviderPayment(c, s.metadata?.charge_id, Number(s.amount_total || 0), 'stripe', s.id);
  }
  return c.json({ received: true });
});
webhooks.post('/mercadopago', async (c) => {
  if (!c.env.MP_WEBHOOK_SECRET || !c.env.MP_ACCESS_TOKEN) return fail(c, 'not_configured', 503);
  const payload = await c.req.text();
  const parts = Object.fromEntries((c.req.header('x-signature') || '').split(',').map((p) => p.trim().split('=')));
  const dataId = new URL(c.req.url).searchParams.get('data.id') || JSON.parse(payload || '{}')?.data?.id;
  const manifest = `id:${dataId};request-id:${c.req.header('x-request-id') || ''};ts:${parts.ts};`;
  if (!parts.v1 || !safeEqual(await hmacHex(c.env.MP_WEBHOOK_SECRET, manifest), parts.v1)) return fail(c, 'bad_signature', 400);
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, { headers: { Authorization: `Bearer ${c.env.MP_ACCESS_TOKEN}` } });
  const payment: any = await r.json().catch(() => ({}));
  if (r.ok && payment.status === 'approved')
    await recordProviderPayment(c, payment.external_reference, Math.round(Number(payment.transaction_amount || 0) * 100), 'mercadopago', String(payment.id));
  return c.json({ received: true });
});
