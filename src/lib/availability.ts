import { DAY_MS } from './domain';

export type Rental = { id: string; equipment_id: string; starts_at: string; ends_at: string; status: string; customer_name: string; contract_number: string };
export type Segment = { id: string; col: number; span: number; status: 'reservada' | 'retirada' | 'atrasada'; label: string };

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
export const daysFrom = (start: Date, n: number) => Array.from({ length: n }, (_, i) => addDays(start, i));
const active = (r: Rental) => r.status === 'reservada' || r.status === 'retirada';
/** Locação na rua e atrasada continua ocupando o equipamento até hoje. */
const effectiveEnd = (r: Rental, now = new Date()) => (r.status === 'retirada' && new Date(r.ends_at) < now ? now : new Date(r.ends_at));

/** Barras de período de um equipamento dentro da janela de dias (colunas 1-based). */
export function segmentsFor(equipmentId: string, rentals: Rental[], days: Date[], now = new Date()): Segment[] {
  const first = days[0], last = addDays(days[days.length - 1], 1);
  return rentals.filter((r) => r.equipment_id === equipmentId && active(r)).flatMap((r) => {
    const s = startOfDay(new Date(r.starts_at)), e = addDays(startOfDay(effectiveEnd(r, now)), 1);
    if (e <= first || s >= last) return [];
    const from = Math.max(0, Math.round((s.getTime() - first.getTime()) / DAY_MS));
    const to = Math.min(days.length, Math.round((e.getTime() - first.getTime()) / DAY_MS));
    const late = r.status === 'retirada' && new Date(r.ends_at) < now;
    return [{ id: r.id, col: from + 1, span: Math.max(1, to - from), status: late ? 'atrasada' as const : r.status as 'reservada' | 'retirada', label: r.customer_name }];
  });
}

/** Dias (chave local) ocupados por outras locações ativas do equipamento. */
export function blockedDays(equipmentId: string, rentals: Rental[], ignoreId = ''): Set<string> {
  const out = new Set<string>();
  for (const r of rentals) {
    if (r.equipment_id !== equipmentId || !active(r) || r.id === ignoreId) continue;
    const end = startOfDay(effectiveEnd(r));
    for (let d = startOfDay(new Date(r.starts_at)); d <= end; d = addDays(d, 1)) out.add(dayKey(d));
  }
  return out;
}

/** Primeiro dia livre a partir de hoje (até 120 dias à frente). */
export function nextFreeDay(equipmentId: string, rentals: Rental[], from = new Date()): Date | null {
  const blocked = blockedDays(equipmentId, rentals);
  for (let d = startOfDay(from), i = 0; i < 120; d = addDays(d, 1), i++) if (!blocked.has(dayKey(d))) return d;
  return null;
}

export const atTime = (d: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
};

export type Busy = { from: Date; to: Date; label: string };
/** Períodos ocupados por outras locações ativas, para explicar o choque no calendário. */
export function busyRanges(equipmentId: string, rentals: Rental[], ignoreId = ''): Busy[] {
  return rentals.filter((r) => r.equipment_id === equipmentId && active(r) && r.id !== ignoreId)
    .map((r) => ({ from: startOfDay(new Date(r.starts_at)), to: startOfDay(effectiveEnd(r)), label: r.customer_name }));
}
