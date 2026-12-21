import { Hono } from 'hono';
import { PHOTO_MAX_BYTES, validDocument, validatePhoto } from '../lib/domain';
import { body, cents, fail, id, now, str, type C, type Env, type Vars } from './util';

export const catalog = new Hono<{ Bindings: Env; Variables: Vars }>();

const ownedEquipment = (c: C) => c.env.DB.prepare('SELECT * FROM equipment WHERE id=? AND user_id=?').bind(c.req.param('id'), c.get('userId')).first<any>();
const ownedCustomer = (c: C) => c.env.DB.prepare('SELECT * FROM customers WHERE id=? AND user_id=?').bind(c.req.param('id'), c.get('userId')).first<any>();
const hasActiveRentals = async (c: C, column: 'equipment_id' | 'customer_id', value: string) =>
  Boolean(await c.env.DB.prepare(`SELECT 1 FROM reservations WHERE ${column}=? AND status IN ('reservada','retirada') LIMIT 1`).bind(value).first());

function equipmentInput(b: Record<string, any>, current?: any) {
  const pick = <T>(key: string, fallback: T, map: (v: unknown) => T) => (b[key] !== undefined ? map(b[key]) : fallback);
  return {
    name: pick('name', current?.name ?? '', (v) => str(v, 160)),
    category: pick('category', current?.category ?? 'geral', (v) => str(v, 80) || 'geral'),
    serial: pick('serial', current?.serial ?? '', (v) => str(v, 80)),
    daily_cents: pick('daily_cents', current?.daily_cents ?? 0, cents),
    deposit_cents: pick('deposit_cents', current?.deposit_cents ?? 0, cents),
    status: pick('status', current?.status ?? 'galpao', (v) => (v === 'oficina' ? 'oficina' : 'galpao')),
    notes: pick('notes', current?.notes ?? '', (v) => str(v, 500)),
  };
}

catalog.post('/equipment', async (c) => {
  const row = equipmentInput(await body(c));
  if (!row.name || row.daily_cents <= 0) return fail(c, 'invalid_input', 400);
  const eid = id();
  await c.env.DB.prepare('INSERT INTO equipment (id,user_id,name,category,serial,daily_cents,deposit_cents,status,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .bind(eid, c.get('userId'), row.name, row.category, row.serial, row.daily_cents, row.deposit_cents, row.status, row.notes, now()).run();
  return c.json({ id: eid, ...row }, 201);
});
catalog.patch('/equipment/:id', async (c) => {
  const current = await ownedEquipment(c);
  if (!current) return fail(c, 'not_found', 404);
  const row = equipmentInput(await body(c), current);
  if (!row.name || row.daily_cents <= 0) return fail(c, 'invalid_input', 400);
  if (row.status === 'oficina' && current.status !== 'oficina') {
    const out = await c.env.DB.prepare("SELECT 1 FROM reservations WHERE equipment_id=? AND status='retirada' LIMIT 1").bind(current.id).first();
    if (out) return fail(c, 'equipment_out', 409);
  }
  await c.env.DB.prepare('UPDATE equipment SET name=?, category=?, serial=?, daily_cents=?, deposit_cents=?, status=?, notes=? WHERE id=? AND user_id=?')
    .bind(row.name, row.category, row.serial, row.daily_cents, row.deposit_cents, row.status, row.notes, current.id, c.get('userId')).run();
  return c.json({ ok: true });
});
catalog.delete('/equipment/:id', async (c) => {
  const eq = await ownedEquipment(c);
  if (!eq) return fail(c, 'not_found', 404);
  if (await hasActiveRentals(c, 'equipment_id', eq.id)) return fail(c, 'has_active_rentals', 409);
  await c.env.DB.prepare('UPDATE equipment SET archived_at=? WHERE id=?').bind(now(), eq.id).run();
  return c.json({ ok: true });
});
catalog.post('/equipment/:id/restore', async (c) => {
  const eq = await ownedEquipment(c);
  if (!eq) return fail(c, 'not_found', 404);
  await c.env.DB.prepare('UPDATE equipment SET archived_at=NULL WHERE id=?').bind(eq.id).run();
  return c.json({ ok: true });
});

// Foto do equipamento: R2 pelo binding PHOTOS. Sem binding (produção mal configurada) responde
// erro claro — nunca grava em lugar improvisado. Em desenvolvimento, `wrangler dev --local` simula o R2.
catalog.post('/equipment/:id/photo', async (c) => {
  const eq = await ownedEquipment(c);
  if (!eq) return fail(c, 'not_found', 404);
  if (!c.env.PHOTOS) return fail(c, 'photo_storage_not_configured', 503);
  const form = await c.req.formData().catch(() => null);
  const file = form?.get('photo');
  if (!(file instanceof File)) return fail(c, 'photo_empty', 400);
  if (file.size > PHOTO_MAX_BYTES) return fail(c, 'photo_too_large', 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let kind;
  try { kind = validatePhoto(bytes); }
  catch (e: any) { return fail(c, e.message, e.message === 'photo_too_large' ? 413 : 400); }
  const key = `equipment/${eq.id}/${crypto.randomUUID()}.${kind.ext}`;
  await c.env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: kind.contentType } });
  if (eq.photo_key) await c.env.PHOTOS.delete(eq.photo_key).catch(() => {});
  await c.env.DB.prepare('UPDATE equipment SET photo_key=?, photo_type=? WHERE id=?').bind(key, kind.contentType, eq.id).run();
  return c.json({ ok: true, photo_url: `/api/equipment/${eq.id}/photo?v=${Date.now()}` });
});
catalog.delete('/equipment/:id/photo', async (c) => {
  const eq = await ownedEquipment(c);
  if (!eq) return fail(c, 'not_found', 404);
  if (eq.photo_key && c.env.PHOTOS) await c.env.PHOTOS.delete(eq.photo_key).catch(() => {});
  await c.env.DB.prepare('UPDATE equipment SET photo_key=NULL, photo_type=NULL WHERE id=?').bind(eq.id).run();
  return c.json({ ok: true });
});
catalog.get('/equipment/:id/photo', async (c) => {
  const eq = await ownedEquipment(c);
  if (!eq?.photo_key) return fail(c, 'not_found', 404);
  if (!c.env.PHOTOS) return fail(c, 'photo_storage_not_configured', 503);
  const object = await c.env.PHOTOS.get(eq.photo_key);
  if (!object) return fail(c, 'not_found', 404);
  return new Response(object.body, { headers: {
    'Content-Type': eq.photo_type || object.httpMetadata?.contentType || 'application/octet-stream',
    'Cache-Control': 'private, max-age=300',
  } });
});

function customerInput(b: Record<string, any>, current?: any) {
  const pick = (key: string, max: number) => (b[key] !== undefined ? str(b[key], max) : current?.[key] ?? '');
  return { name: pick('name', 160), document: pick('document', 40), email: pick('email', 200), phone: pick('phone', 40), address: pick('address', 300) };
}
const customerError = (row: ReturnType<typeof customerInput>) =>
  !row.name ? 'invalid_input' : !validDocument(row.document) ? 'invalid_document'
  : row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email) ? 'invalid_email' : '';

catalog.post('/customers', async (c) => {
  const row = customerInput(await body(c));
  const error = customerError(row);
  if (error) return fail(c, error, 400);
  const cid = id();
  await c.env.DB.prepare('INSERT INTO customers (id,user_id,name,document,email,phone,address,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(cid, c.get('userId'), row.name, row.document, row.email, row.phone, row.address, now()).run();
  return c.json({ id: cid, ...row }, 201);
});
catalog.get('/customers', async (c) => c.json((await c.env.DB.prepare('SELECT * FROM customers WHERE user_id=? AND archived_at IS NULL ORDER BY name').bind(c.get('userId')).all()).results));
catalog.patch('/customers/:id', async (c) => {
  const current = await ownedCustomer(c);
  if (!current) return fail(c, 'not_found', 404);
  const row = customerInput(await body(c), current);
  const error = customerError(row);
  if (error) return fail(c, error, 400);
  await c.env.DB.prepare('UPDATE customers SET name=?, document=?, email=?, phone=?, address=? WHERE id=?')
    .bind(row.name, row.document, row.email, row.phone, row.address, current.id).run();
  return c.json({ ok: true });
});
catalog.delete('/customers/:id', async (c) => {
  const cu = await ownedCustomer(c);
  if (!cu) return fail(c, 'not_found', 404);
  if (await hasActiveRentals(c, 'customer_id', cu.id)) return fail(c, 'has_active_rentals', 409);
  await c.env.DB.prepare('UPDATE customers SET archived_at=? WHERE id=?').bind(now(), cu.id).run();
  return c.json({ ok: true });
});
catalog.post('/customers/:id/restore', async (c) => {
  const cu = await ownedCustomer(c);
  if (!cu) return fail(c, 'not_found', 404);
  await c.env.DB.prepare('UPDATE customers SET archived_at=NULL WHERE id=?').bind(cu.id).run();
  return c.json({ ok: true });
});
