// Fictitious demo data only. Usage: npm run dev (in another terminal), then npm run seed:demo
const base = process.env.PEVRA_URL || 'http://127.0.0.1:8871';
const email = process.env.DEMO_EMAIL || 'demo@pevra.example';
const password = process.env.DEMO_PASSWORD || 'demo-pevra-123';
let cookie = '';
async function call(path, body) {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });
  const set = r.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const data = await r.json().catch(() => ({}));
  if (!r.ok && data.error !== 'email_taken') throw new Error(`${path}: ${r.status} ${JSON.stringify(data)}`);
  return data;
}
await call('/api/auth/register', { company: 'Locadora Exemplo (dados fictícios)', email, password });
if (!cookie) await call('/api/auth/login', { email, password });
const equipment = [
  { name: 'Gerador 15 kVA', category: 'gerador', serial: 'GER-001', daily_cents: 45000, deposit_cents: 100000 },
  { name: 'Andaime tubular 2x2', category: 'andaime', serial: 'AND-014', daily_cents: 9000, deposit_cents: 30000 },
  { name: 'Betoneira 400 L', category: 'betoneira', serial: 'BET-007', daily_cents: 18000, deposit_cents: 50000 },
  { name: 'Compressor 10 pcm', category: 'compressor', serial: 'COM-003', daily_cents: 22000, deposit_cents: 60000 },
];
const ids = [];
for (const e of equipment) ids.push((await call('/api/equipment', e)).id);
const customer = await call('/api/customers', { name: 'Construtora Exemplo LTDA (fictícia)', document: '00.000.000/0001-00', email: 'obra@exemplo.example', phone: '(21) 90000-0000' });
const day = 864e5;
await call('/api/reservations', { equipment_id: ids[1], customer_id: customer.id, starts_at: new Date(Date.now() - day).toISOString(), ends_at: new Date(Date.now() + 2 * day).toISOString(), installments: 3 })
  .then((r) => call(`/api/reservations/${r.id}/checkout`, {}));
await call('/api/reservations', { equipment_id: ids[2], customer_id: customer.id, starts_at: new Date(Date.now() - 3 * day).toISOString(), ends_at: new Date(Date.now() - day).toISOString(), installments: 2 })
  .then((r) => call(`/api/reservations/${r.id}/checkout`, {}));
console.log(`Demo pronta (dados fictícios): ${email} / ${password}`);
