export type EquipmentStatus = 'galpao' | 'reservado' | 'rua' | 'atrasado' | 'oficina';
export const EQUIPMENT_STATUSES: EquipmentStatus[] = ['galpao', 'reservado', 'rua', 'atrasado', 'oficina'];
export const DAY_MS = 86_400_000;

export function rentalDays(startsAt: string, endsAt: string): number {
  const ms = Date.parse(endsAt) - Date.parse(startsAt);
  if (!Number.isFinite(ms) || ms <= 0) throw new Error('invalid_period');
  return Math.max(1, Math.ceil(ms / DAY_MS));
}

/** Período válido: datas reais, fim depois do início e fim ainda no futuro. */
export function validatePeriod(startsAt: string, endsAt: string, now = new Date()): number {
  const days = rentalDays(startsAt, endsAt);
  if (Date.parse(endsAt) <= now.getTime()) throw new Error('period_in_past');
  return days;
}

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return Date.parse(aStart) < Date.parse(bEnd) && Date.parse(bStart) < Date.parse(aEnd);
}

export function splitInstallments(totalCents: number, installments: number): number[] {
  if (!Number.isInteger(installments) || installments < 1 || installments > 12) throw new Error('invalid_installments');
  if (!Number.isInteger(totalCents) || totalCents <= 0) throw new Error('invalid_total');
  const base = Math.floor(totalCents / installments);
  const rest = totalCents - base * installments;
  return Array.from({ length: installments }, (_, i) => base + (i < rest ? 1 : 0));
}

export type ChargeState = 'aberta' | 'parcial' | 'paga' | 'cancelada';
export function chargeState(totalCents: number, paidCents: number, cancelled = false): ChargeState {
  if (cancelled) return 'cancelada';
  if (paidCents <= 0) return 'aberta';
  if (paidCents >= totalCents) return 'paga';
  return 'parcial';
}

/** Valor pago acima do devido (cancelamento, encerramento antecipado) ainda não estornado. */
export function refundDue(totalCents: number, paidCents: number, refundedCents: number, cancelled = false): number {
  const owed = cancelled ? 0 : totalCents;
  return Math.max(0, paidCents - owed - refundedCents);
}

export function derivedStatus(manual: string, active: { status: string; ends_at: string } | null, now = new Date()): EquipmentStatus {
  if (manual === 'oficina') return 'oficina';
  if (active?.status === 'retirada') return Date.parse(active.ends_at) < now.getTime() ? 'atrasado' : 'rua';
  if (active?.status === 'reservada') return 'reservado';
  return 'galpao';
}

export function contractNumber(date = new Date(), suffix = ''): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `PV-${y}${m}-${suffix.toUpperCase().slice(0, 6) || '000001'}`;
}
export function receiptNumber(date: Date, paymentId: string): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `RC-${y}${m}-${paymentId.replaceAll('-', '').toUpperCase().slice(0, 6)}`;
}

export type Settlement = { rentFinal: number; depositApplied: number; chargeTotal: number; extraDamage: number; days: number };
/**
 * Acerto da devolução: diárias pelo período realmente usado (retirada → devolução), avaria
 * abatida da caução quando pedido; o excedente vira uma cobrança separada.
 */
export function settleReturn(o: { pickedUpAt: string; returnedAt: string; dailyCents: number; damageCents: number; deductDeposit: boolean; depositCents: number }): Settlement {
  const days = rentalDays(o.pickedUpAt, o.returnedAt);
  const rentFinal = days * o.dailyCents;
  const depositApplied = o.deductDeposit ? Math.min(o.damageCents, o.depositCents) : 0;
  return { days, rentFinal, depositApplied, chargeTotal: rentFinal + depositApplied, extraDamage: o.damageCents - depositApplied };
}

function digitsOf(v: string) { return v.replace(/\D/g, ''); }
function checkDigit(base: number[], weights: number[]): number {
  const sum = base.reduce((a, d, i) => a + d * weights[i], 0) % 11;
  return sum < 2 ? 0 : 11 - sum;
}
/** CPF (11) ou CNPJ (14) com dígitos verificadores; vazio é aceito (campo opcional). */
export function validDocument(value: string): boolean {
  const d = digitsOf(value);
  if (d === '') return true;
  if (/^(\d)\1+$/.test(d)) return false;
  const n = [...d].map(Number);
  if (d.length === 11) return checkDigit(n.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]) === n[9] && checkDigit(n.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) === n[10];
  if (d.length === 14) {
    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    return checkDigit(n.slice(0, 12), w1) === n[12] && checkDigit(n.slice(0, 13), [6, ...w1]) === n[13];
  }
  return false;
}

/** CSV seguro: aspas escapadas e células que o Excel leria como fórmula ganham apóstrofo. */
export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const cell = (v: unknown) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
}

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export type PhotoKind = { ext: 'jpg' | 'png' | 'webp'; contentType: string };

/** Valida a foto pelos bytes reais (magic bytes), não pelo nome/MIME declarado. */
export function validatePhoto(bytes: Uint8Array): PhotoKind {
  if (bytes.length === 0) throw new Error('photo_empty');
  if (bytes.length > PHOTO_MAX_BYTES) throw new Error('photo_too_large');
  const [a, b, c, d] = bytes;
  if (a === 0xff && b === 0xd8 && c === 0xff) return { ext: 'jpg', contentType: 'image/jpeg' };
  if (a === 0x89 && b === 0x50 && c === 0x4e && d === 0x47) return { ext: 'png', contentType: 'image/png' };
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === 'RIFF' && webp === 'WEBP') return { ext: 'webp', contentType: 'image/webp' };
  throw new Error('photo_type_invalid');
}
