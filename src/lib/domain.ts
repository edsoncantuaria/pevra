export type EquipmentStatus = 'galpao' | 'reservado' | 'rua' | 'atrasado' | 'oficina';
export const EQUIPMENT_STATUSES: EquipmentStatus[] = ['galpao', 'reservado', 'rua', 'atrasado', 'oficina'];

export function rentalDays(startsAt: string, endsAt: string): number {
  const ms = Date.parse(endsAt) - Date.parse(startsAt);
  if (!Number.isFinite(ms) || ms <= 0) throw new Error('invalid_period');
  return Math.max(1, Math.ceil(ms / 86_400_000));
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

export function chargeState(totalCents: number, paidCents: number): 'aberta' | 'parcial' | 'paga' {
  if (paidCents <= 0) return 'aberta';
  if (paidCents >= totalCents) return 'paga';
  return 'parcial';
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
