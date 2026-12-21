// Dados fictícios de demonstração, só para uso local. Nunca rodar contra produção.
// Uso: npm run dev (outro terminal) e depois npm run seed:demo.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const base = process.env.PEVRA_URL || 'http://127.0.0.1:8871';
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(base)) throw new Error('seed:demo só roda contra o servidor local');
const email = process.env.DEMO_EMAIL || 'demo@pevra.example';
const password = process.env.DEMO_PASSWORD || 'demo-pevra-123';
let cookie = '';
async function call(path, body, form) {
  const r = await fetch(base + path, { method: 'POST', headers: form ? { Cookie: cookie } : { 'Content-Type': 'application/json', Cookie: cookie }, body: form ?? JSON.stringify(body ?? {}) });
  const set = r.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const data = await r.json().catch(() => ({}));
  if (!r.ok && data.error !== 'email_taken') throw new Error(`${path}: ${r.status} ${JSON.stringify(data)}`);
  return data;
}
await call('/api/auth/register', { company: 'Locadora Exemplo (dados fictícios)', email, password });
if (!cookie) await call('/api/auth/login', { email, password });

const eq = [
  { name: 'Mini-escavadeira 3,5 t', category: 'escavadeira', serial: 'MEC-001', daily_cents: 98000, deposit_cents: 300000 },
  { name: 'Gerador 15 kVA', category: 'gerador', serial: 'GER-001', daily_cents: 45000, deposit_cents: 100000 },
  { name: 'Andaime tubular 2x2', category: 'andaime', serial: 'AND-014', daily_cents: 9000, deposit_cents: 30000 },
  { name: 'Betoneira 400 L', category: 'betoneira', serial: 'BET-007', daily_cents: 18000, deposit_cents: 50000 },
  { name: 'Compressor 10 pcm', category: 'compressor', serial: 'COM-003', daily_cents: 22000, deposit_cents: 60000 },
];
const ids = [];
for (const e of eq) ids.push((await call('/api/equipment', e)).id);
const form = new FormData();
form.append('photo', new Blob([readFileSync('public/img/hero-720.jpg')], { type: 'image/jpeg' }), 'mini-escavadeira.jpg');
await call(`/api/equipment/${ids[0]}/photo`, null, form);
const c1 = await call('/api/customers', { name: 'Construtora Exemplo LTDA (fictícia)', document: '11.222.333/0001-81', email: 'obra@exemplo.example', phone: '(21) 90000-0000' });
const c2 = await call('/api/customers', { name: 'Reformas Modelo ME (fictícia)', document: '529.982.247-25', email: 'reformas@exemplo.example', phone: '(21) 90000-1111' });

const day = 864e5, at = (n, h) => { const d = new Date(Date.now() + n * day); d.setHours(h, 0, 0, 0); return d.toISOString(); };
async function rent(equipment, customer, from, to, installments, pickup) {
  const r = await call('/api/reservations', { equipment_id: equipment, customer_id: customer, starts_at: from, ends_at: to, installments });
  if (pickup) await call(`/api/reservations/${r.id}/checkout`);
  return r;
}
const lateRental = await rent(ids[3], c1.id, at(1, 8), at(2, 18), 2, true);   // vira atrasada abaixo
await rent(ids[2], c1.id, at(0, 8), at(3, 18), 3, true);
await rent(ids[0], c2.id, at(2, 8), at(5, 18), 1, false);
await rent(ids[1], c2.id, at(4, 8), at(7, 18), 1, false);
// Atraso: reservas passadas não passam pela validação de período futuro; o seed ajusta as datas direto no banco local.
const shift = (n) => new Date(Date.now() - n * day).toISOString();
const sql = `UPDATE reservations SET starts_at='${shift(4)}', ends_at='${shift(1)}', picked_up_at='${shift(4)}' WHERE id='${lateRental.id}';`;
execFileSync('npx', ['wrangler', 'd1', 'execute', 'pevra-db', '--local', '--command', sql], { stdio: 'ignore' });
console.log(`Demo local pronta (dados fictícios): ${email} / ${password}`);
