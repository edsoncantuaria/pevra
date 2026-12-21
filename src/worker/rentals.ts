import { Hono } from 'hono';
import { contractNumber, overlaps, rentalDays, settleReturn, splitInstallments, validatePeriod } from '../lib/domain';
import { body, cents, fail, id, now, str, type C, type Env, type Vars } from './util';

export const rentals = new Hono<{ Bindings: Env; Variables: Vars }>();

const ownedReservation = (c: C) => c.env.DB.prepare('SELECT * FROM reservations WHERE id=? AND user_id=?').bind(c.req.param('id'), c.get('userId')).first<any>();
const conflicts = async (c: C, equipmentId: string, startsAt: string, endsAt: string, ignoreId = '') => {
  const actives = (await c.env.DB.prepare("SELECT id,starts_at,ends_at FROM reservations WHERE equipment_id=? AND status IN ('reservada','retirada')").bind(equipmentId).all<any>()).results;
  return actives.some((r) => r.id !== ignoreId && overlaps(startsAt, endsAt, r.starts_at, r.ends_at));
};
const periodError = (startsAt: string, endsAt: string): { days: number } | { error: string } => {
  try { return { days: validatePeriod(startsAt, endsAt) }; }
  catch (e: any) { return { error: e.message === 'period_in_past' ? 'period_in_past' : 'invalid_period' }; }
};
const mainCharge = (c: C, reservationId: string) =>
  c.env.DB.prepare("SELECT * FROM charges WHERE reservation_id=? AND kind='locacao'").bind(reservationId).first<any>();

rentals.post('/reservations', async (c) => {
  const b = await body(c); const uid = c.get('userId');
  const eq = await c.env.DB.prepare('SELECT * FROM equipment WHERE id=? AND user_id=? AND archived_at IS NULL').bind(str(b.equipment_id, 80), uid).first<any>();
  const cu = await c.env.DB.prepare('SELECT * FROM customers WHERE id=? AND user_id=? AND archived_at IS NULL').bind(str(b.customer_id, 80), uid).first<any>();
  if (!eq || !cu) return fail(c, 'not_found', 404);
  if (eq.status === 'oficina') return fail(c, 'equipment_in_workshop', 409);
  const startsAt = str(b.starts_at, 40), endsAt = str(b.ends_at, 40);
  const period = periodError(startsAt, endsAt);
  if ('error' in period) return fail(c, period.error, 400);
  const installments = Number(b.installments || 1);
  try { splitInstallments(100, installments); } catch { return fail(c, 'invalid_installments', 400); }
  if (await conflicts(c, eq.id, startsAt, endsAt)) return fail(c, 'equipment_unavailable', 409);
  const total = period.days * eq.daily_cents;
  const rid = id(); const number = contractNumber(new Date(), rid.replaceAll('-', ''));
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO reservations (id,user_id,equipment_id,customer_id,starts_at,ends_at,status,total_cents,deposit_cents,contract_number,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(rid, uid, eq.id, cu.id, startsAt, endsAt, 'reservada', total, eq.deposit_cents, number, now()),
    c.env.DB.prepare('INSERT INTO charges (id,user_id,reservation_id,label,total_cents,installments,status,created_at,kind) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id(), uid, rid, `Locação ${eq.name} · ${number}`, total + eq.deposit_cents, installments, 'aberta', now(), 'locacao'),
  ]);
  return c.json({ id: rid, contract_number: number, total_cents: total, deposit_cents: eq.deposit_cents, days: period.days }, 201);
});

// Remarcar: reservada troca o período inteiro; retirada só estende/encurta a devolução prevista.
rentals.post('/reservations/:id/reschedule', async (c) => {
  const b = await body(c);
  const res = await ownedReservation(c);
  if (!res) return fail(c, 'not_found', 404);
  if (!['reservada', 'retirada'].includes(res.status)) return fail(c, 'invalid_state', 409);
  const startsAt = res.status === 'retirada' ? res.starts_at : str(b.starts_at, 40);
  const endsAt = str(b.ends_at, 40);
  const period = periodError(startsAt, endsAt);
  if ('error' in period) return fail(c, period.error, 400);
  if (await conflicts(c, res.equipment_id, startsAt, endsAt, res.id)) return fail(c, 'equipment_unavailable', 409);
  const oldDays = rentalDays(res.starts_at, res.ends_at);
  const total = Math.round((res.total_cents / oldDays) * period.days);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE reservations SET starts_at=?, ends_at=?, total_cents=? WHERE id=?').bind(startsAt, endsAt, total, res.id),
    c.env.DB.prepare("UPDATE charges SET total_cents=? WHERE reservation_id=? AND kind='locacao'").bind(total + res.deposit_cents, res.id),
  ]);
  return c.json({ ok: true, total_cents: total, days: period.days });
});

rentals.post('/reservations/:id/checkout', async (c) => {
  const res = await ownedReservation(c);
  if (!res) return fail(c, 'not_found', 404);
  if (res.status !== 'reservada') return fail(c, 'invalid_state', 409);
  const eq = await c.env.DB.prepare('SELECT status FROM equipment WHERE id=?').bind(res.equipment_id).first<any>();
  if (eq?.status === 'oficina') return fail(c, 'equipment_in_workshop', 409);
  await c.env.DB.prepare("UPDATE reservations SET status='retirada', picked_up_at=? WHERE id=?").bind(now(), res.id).run();
  return c.json({ ok: true });
});

// Cancelar preserva o que já foi pago: a cobrança vira "cancelada" e o pago fica como valor a estornar.
rentals.post('/reservations/:id/cancel', async (c) => {
  const res = await ownedReservation(c);
  if (!res) return fail(c, 'not_found', 404);
  if (res.status !== 'reservada') return fail(c, 'invalid_state', 409);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE reservations SET status='cancelada', cancelled_at=? WHERE id=?").bind(now(), res.id),
    c.env.DB.prepare("UPDATE charges SET status='cancelada' WHERE reservation_id=?").bind(res.id),
  ]);
  const paid = await c.env.DB.prepare("SELECT COALESCE(SUM(p.amount_cents),0) v FROM payments p JOIN charges ch ON ch.id=p.charge_id WHERE ch.reservation_id=? AND p.status='confirmado'").bind(res.id).first<any>();
  return c.json({ ok: true, refund_due_cents: paid?.v ?? 0 });
});

// Devolução com vistoria e acerto pelo período realmente usado (inclui devolução antecipada).
rentals.post('/reservations/:id/return', async (c) => {
  const b = await body(c); const uid = c.get('userId');
  const res = await ownedReservation(c);
  if (!res) return fail(c, 'not_found', 404);
  if (res.status !== 'retirada') return fail(c, 'invalid_state', 409);
  const damage = cents(b.damage_cents);
  const condition = damage > 0 && b.condition === 'ok' ? 'avaria' : ['ok', 'avaria', 'oficina'].includes(b.condition) ? b.condition : 'ok';
  const returnedAt = now();
  const daily = res.total_cents / rentalDays(res.starts_at, res.ends_at);
  const s = settleReturn({ pickedUpAt: res.picked_up_at || res.starts_at, returnedAt, dailyCents: daily, damageCents: damage, deductDeposit: Boolean(b.deduct_deposit), depositCents: res.deposit_cents });
  const stmts = [
    c.env.DB.prepare("UPDATE reservations SET status='devolvida', returned_at=?, rent_final_cents=?, deposit_applied_cents=? WHERE id=?").bind(returnedAt, s.rentFinal, s.depositApplied, res.id),
    c.env.DB.prepare('INSERT INTO inspections (id,user_id,reservation_id,condition,damage_cents,notes,created_at,deposit_applied_cents) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id(), uid, res.id, condition, damage, str(b.notes, 500), returnedAt, s.depositApplied),
    c.env.DB.prepare("UPDATE charges SET total_cents=? WHERE reservation_id=? AND kind='locacao'").bind(s.chargeTotal, res.id),
    c.env.DB.prepare('UPDATE equipment SET status=? WHERE id=?').bind(condition === 'ok' ? 'galpao' : 'oficina', res.equipment_id),
  ];
  if (s.extraDamage > 0) stmts.push(c.env.DB.prepare('INSERT INTO charges (id,user_id,reservation_id,label,total_cents,installments,status,created_at,kind) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id(), uid, res.id, `Avaria na devolução · ${res.contract_number}`, s.extraDamage, 1, 'aberta', returnedAt, 'avaria'));
  await c.env.DB.batch(stmts);
  const paid = await c.env.DB.prepare("SELECT COALESCE(SUM(p.amount_cents),0) v FROM payments p JOIN charges ch ON ch.id=p.charge_id WHERE ch.reservation_id=? AND ch.kind='locacao' AND p.status='confirmado'").bind(res.id).first<any>();
  return c.json({ ok: true, days: s.days, rent_final_cents: s.rentFinal, deposit_applied_cents: s.depositApplied, damage_cents: damage,
    refund_due_cents: Math.max(0, (paid?.v ?? 0) - s.chargeTotal) });
});

rentals.get('/reservations/:id/contract', async (c) => {
  const res = await ownedReservation(c);
  if (!res) return fail(c, 'not_found', 404);
  const q = (sql: string, ...v: unknown[]) => c.env.DB.prepare(sql).bind(...v).first<any>();
  const [company, customer, equipment, charge, inspection] = await Promise.all([
    q('SELECT company,email FROM users WHERE id=?', res.user_id), q('SELECT * FROM customers WHERE id=?', res.customer_id),
    q('SELECT id,name,category,serial,photo_key FROM equipment WHERE id=?', res.equipment_id), mainCharge(c, res.id),
    q('SELECT * FROM inspections WHERE reservation_id=? ORDER BY created_at DESC', res.id),
  ]);
  return c.json({ reservation: res, company, customer, equipment: { ...equipment, photo_url: equipment.photo_key ? `/api/equipment/${equipment.id}/photo` : null, photo_key: undefined },
    installments: charge?.installments ?? 1, inspection });
});
