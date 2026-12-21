import { Hono } from 'hono';
import { DAY_MS, derivedStatus, splitInstallments, toCsv } from '../lib/domain';
import { summarizeCharge } from './billing';
import { fail, type C, type Env, type Vars } from './util';

export const overview = new Hono<{ Bindings: Env; Variables: Vars }>();

const all = async (c: C, sql: string, ...v: unknown[]) => (await c.env.DB.prepare(sql).bind(...v).all<any>()).results;

overview.get('/me', async (c) =>
  c.json(await c.env.DB.prepare('SELECT id,company,email FROM users WHERE id=?').bind(c.get('userId')).first()));

overview.get('/dashboard', async (c) => {
  const uid = c.get('userId');
  const [equipment, reservations, charges, payments, refunds] = await Promise.all([
    all(c, 'SELECT * FROM equipment WHERE user_id=? AND archived_at IS NULL ORDER BY name', uid),
    all(c, `SELECT r.*, e.name equipment_name, e.photo_key equipment_photo_key, cu.name customer_name FROM reservations r
            JOIN equipment e ON e.id=r.equipment_id JOIN customers cu ON cu.id=r.customer_id WHERE r.user_id=? ORDER BY r.starts_at`, uid),
    all(c, `SELECT ch.*, COALESCE((SELECT SUM(amount_cents) FROM payments WHERE charge_id=ch.id AND status='confirmado'),0) paid_cents,
            COALESCE((SELECT SUM(amount_cents) FROM refunds WHERE charge_id=ch.id),0) refunded_cents FROM charges ch WHERE ch.user_id=? ORDER BY ch.created_at DESC`, uid),
    all(c, "SELECT id,charge_id,amount_cents,method,provider,created_at FROM payments WHERE user_id=? AND status='confirmado' ORDER BY created_at DESC", uid),
    all(c, 'SELECT id,charge_id,amount_cents,method,note,created_at FROM refunds WHERE user_id=? ORDER BY created_at DESC', uid),
  ]);
  const activeByEquipment = new Map<string, any>();
  for (const r of reservations) if (['reservada', 'retirada'].includes(r.status)) {
    const prev = activeByEquipment.get(r.equipment_id);
    if (!prev || r.status === 'retirada') activeByEquipment.set(r.equipment_id, r);
  }
  const chargesOut = charges.map((ch) => {
    const s = summarizeCharge(ch);
    let parts: number[] = [];
    try { parts = splitInstallments(ch.total_cents, ch.installments); } catch { /* total zerado (cancelada) */ }
    return { ...s, parts };
  });
  return c.json({
    equipment: equipment.map((e) => ({ ...e, photo_key: undefined, photo_url: e.photo_key ? `/api/equipment/${e.id}/photo` : null,
      manual_status: e.status, status: derivedStatus(e.status, activeByEquipment.get(e.id) || null) })),
    reservations: reservations.map((r) => ({ ...r, equipment_photo_key: undefined, equipment_photo_url: r.equipment_photo_key ? `/api/equipment/${r.equipment_id}/photo` : null,
      charges: chargesOut.filter((ch) => ch.reservation_id === r.id).map((ch) => ch.id) })),
    charges: chargesOut, payments, refunds,
    providers: { mercadoPago: Boolean(c.env.MP_ACCESS_TOKEN), stripe: Boolean(c.env.STRIPE_SECRET_KEY) },
  });
});

/** Relatório do período: locações iniciadas, recebido, em aberto, a estornar e utilização por equipamento. */
overview.get('/reports', async (c) => {
  const uid = c.get('userId');
  const to = Date.parse(c.req.query('to') || '') || Date.now();
  const from = Date.parse(c.req.query('from') || '') || to - 30 * DAY_MS;
  if (from >= to) return fail(c, 'invalid_period', 400);
  const [equipment, reservations, payments, refunds, charges] = await Promise.all([
    all(c, 'SELECT id,name FROM equipment WHERE user_id=? AND archived_at IS NULL ORDER BY name', uid),
    all(c, "SELECT * FROM reservations WHERE user_id=? AND status<>'cancelada'", uid),
    all(c, "SELECT amount_cents,created_at FROM payments WHERE user_id=? AND status='confirmado'", uid),
    all(c, 'SELECT amount_cents,created_at FROM refunds WHERE user_id=?', uid),
    all(c, `SELECT ch.*, COALESCE((SELECT SUM(amount_cents) FROM payments WHERE charge_id=ch.id AND status='confirmado'),0) paid_cents,
            COALESCE((SELECT SUM(amount_cents) FROM refunds WHERE charge_id=ch.id),0) refunded_cents FROM charges ch WHERE ch.user_id=?`, uid),
  ]);
  const inRange = (iso: string) => Date.parse(iso) >= from && Date.parse(iso) < to;
  const span = (to - from) / DAY_MS;
  const usage = equipment.map((e) => {
    const ms = reservations.filter((r) => r.equipment_id === e.id).reduce((sum, r) => {
      const a = Math.max(from, Date.parse(r.picked_up_at || r.starts_at)), b = Math.min(to, Date.parse(r.returned_at || r.ends_at));
      return sum + Math.max(0, b - a);
    }, 0);
    return { id: e.id, name: e.name, rented_days: Math.round((ms / DAY_MS) * 10) / 10, utilization: Math.min(1, ms / (to - from)) };
  });
  const sums = charges.map(summarizeCharge);
  return c.json({
    from: new Date(from).toISOString(), to: new Date(to).toISOString(), days: Math.round(span),
    rentals: reservations.filter((r) => inRange(r.starts_at)).length,
    received_cents: payments.filter((p) => inRange(p.created_at)).reduce((a, p) => a + p.amount_cents, 0),
    refunded_cents: refunds.filter((p) => inRange(p.created_at)).reduce((a, p) => a + p.amount_cents, 0),
    open_cents: sums.filter((s) => s.status !== 'cancelada').reduce((a, s) => a + Math.max(0, s.total_cents - s.paid_cents), 0),
    refund_due_cents: sums.reduce((a, s) => a + s.refund_due_cents, 0),
    late: reservations.filter((r) => r.status === 'retirada' && Date.parse(r.ends_at) < Date.now()).length,
    usage,
  });
});

const EXPORTS: Record<string, { sql: string; columns: string[] }> = {
  reservations: { sql: `SELECT r.contract_number, r.status, e.name equipment, cu.name customer, r.starts_at, r.ends_at, r.picked_up_at, r.returned_at,
    r.total_cents, r.deposit_cents, r.rent_final_cents, r.deposit_applied_cents FROM reservations r JOIN equipment e ON e.id=r.equipment_id
    JOIN customers cu ON cu.id=r.customer_id WHERE r.user_id=? ORDER BY r.starts_at`,
    columns: ['contract_number', 'status', 'equipment', 'customer', 'starts_at', 'ends_at', 'picked_up_at', 'returned_at', 'total_cents', 'deposit_cents', 'rent_final_cents', 'deposit_applied_cents'] },
  payments: { sql: `SELECT p.created_at, ch.label, p.amount_cents, p.method, p.provider FROM payments p JOIN charges ch ON ch.id=p.charge_id
    WHERE p.user_id=? AND p.status='confirmado' ORDER BY p.created_at`, columns: ['created_at', 'label', 'amount_cents', 'method', 'provider'] },
  equipment: { sql: 'SELECT name, category, serial, daily_cents, deposit_cents, status, notes FROM equipment WHERE user_id=? AND archived_at IS NULL ORDER BY name',
    columns: ['name', 'category', 'serial', 'daily_cents', 'deposit_cents', 'status', 'notes'] },
  customers: { sql: 'SELECT name, document, email, phone, address FROM customers WHERE user_id=? AND archived_at IS NULL ORDER BY name',
    columns: ['name', 'document', 'email', 'phone', 'address'] },
};
overview.get('/export/:kind', async (c) => {
  const spec = EXPORTS[c.req.param('kind').replace(/\.csv$/, '')];
  if (!spec) return fail(c, 'not_found', 404);
  const rows = await all(c, spec.sql, c.get('userId'));
  return new Response('\uFEFF' + toCsv(rows, spec.columns), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pevra-${c.req.param('kind').replace(/\.csv$/, '')}.csv"` } });
});

/** Backup completo da conta em JSON (sem hashes nem tokens). */
overview.get('/backup', async (c) => {
  const uid = c.get('userId');
  const tables = ['equipment', 'customers', 'reservations', 'charges', 'payments', 'refunds', 'inspections'];
  const data: Record<string, unknown> = { exported_at: new Date().toISOString(), app: 'pevra' };
  for (const t of tables) data[t] = await all(c, `SELECT * FROM ${t} WHERE user_id=?`, uid);
  return new Response(JSON.stringify(data, null, 2), { headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="pevra-backup.json"' } });
});
