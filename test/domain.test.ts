import { describe, expect, it } from 'vitest';
import { chargeState, contractNumber, derivedStatus, overlaps, receiptNumber, refundDue, rentalDays, settleReturn, splitInstallments, toCsv, validDocument, validatePeriod, validatePhoto, PHOTO_MAX_BYTES } from '../src/lib/domain';
import { buildResetEmail } from '../src/worker/index';

describe('rental period', () => {
  it('counts partial days as a full day', () => {
    expect(rentalDays('2026-12-12T08:00:00Z', '2026-12-14T09:00:00Z')).toBe(3);
  });
  it('rejects inverted periods', () => {
    expect(() => rentalDays('2026-12-14T08:00:00Z', '2026-12-12T08:00:00Z')).toThrow('invalid_period');
  });
  it('rejects periods that end in the past', () => {
    const now = new Date('2026-12-20T12:00:00Z');
    expect(() => validatePeriod('2026-12-10T08:00:00Z', '2026-12-12T08:00:00Z', now)).toThrow('period_in_past');
    expect(validatePeriod('2026-12-19T08:00:00Z', '2026-12-21T08:00:00Z', now)).toBe(2);
  });
  it('detects overlap but allows back-to-back bookings', () => {
    expect(overlaps('2026-12-12T08:00Z', '2026-12-14T08:00Z', '2026-12-13T08:00Z', '2026-12-15T08:00Z')).toBe(true);
    expect(overlaps('2026-12-12T08:00Z', '2026-12-14T08:00Z', '2026-12-14T08:00Z', '2026-12-16T08:00Z')).toBe(false);
  });
});
describe('installments and charge state', () => {
  it('splits 2-12 installments without losing cents', () => {
    for (const n of [2, 3, 7, 12]) {
      const parts = splitInstallments(100_001, n);
      expect(parts).toHaveLength(n);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(100_001);
    }
  });
  it('rejects 0 and more than 12 installments', () => {
    expect(() => splitInstallments(1000, 13)).toThrow();
    expect(() => splitInstallments(1000, 0)).toThrow();
  });
  it('tracks partial payment and cancellation', () => {
    expect(chargeState(1000, 0)).toBe('aberta');
    expect(chargeState(1000, 400)).toBe('parcial');
    expect(chargeState(1000, 1000)).toBe('paga');
    expect(chargeState(1000, 400, true)).toBe('cancelada');
  });
  it('computes the refund due after cancellation or early settlement', () => {
    expect(refundDue(1000, 400, 0, true)).toBe(400);
    expect(refundDue(1000, 400, 150, true)).toBe(250);
    expect(refundDue(600, 1000, 0)).toBe(400);
    expect(refundDue(1000, 400, 0)).toBe(0);
  });
});
describe('yard status', () => {
  const now = new Date('2026-12-12T12:00:00Z');
  it('shows late after expected return', () => {
    expect(derivedStatus('galpao', { status: 'retirada', ends_at: '2026-12-11T12:00:00Z' }, now)).toBe('atrasado');
    expect(derivedStatus('galpao', { status: 'retirada', ends_at: '2026-12-13T12:00:00Z' }, now)).toBe('rua');
    expect(derivedStatus('galpao', { status: 'reservada', ends_at: '2026-12-13T12:00:00Z' }, now)).toBe('reservado');
    expect(derivedStatus('oficina', { status: 'reservada', ends_at: '2026-12-13T12:00:00Z' }, now)).toBe('oficina');
  });
});
describe('return settlement', () => {
  const base = { dailyCents: 10_000, depositCents: 30_000 };
  it('bills the period actually used (early return)', () => {
    const s = settleReturn({ ...base, pickedUpAt: '2026-12-10T08:00:00Z', returnedAt: '2026-12-11T10:00:00Z', damageCents: 0, deductDeposit: false });
    expect(s).toMatchObject({ days: 2, rentFinal: 20_000, depositApplied: 0, chargeTotal: 20_000, extraDamage: 0 });
  });
  it('adds extra days when returned late', () => {
    const s = settleReturn({ ...base, pickedUpAt: '2026-12-10T08:00:00Z', returnedAt: '2026-12-14T09:00:00Z', damageCents: 0, deductDeposit: false });
    expect(s.days).toBe(5);
  });
  it('deducts damage from the deposit and bills only the excess', () => {
    const s = settleReturn({ ...base, pickedUpAt: '2026-12-10T08:00:00Z', returnedAt: '2026-12-11T08:00:00Z', damageCents: 50_000, deductDeposit: true });
    expect(s).toMatchObject({ depositApplied: 30_000, extraDamage: 20_000, chargeTotal: s.rentFinal + 30_000 });
  });
  it('bills the whole damage separately when not deducted from the deposit', () => {
    const s = settleReturn({ ...base, pickedUpAt: '2026-12-10T08:00:00Z', returnedAt: '2026-12-11T08:00:00Z', damageCents: 5_000, deductDeposit: false });
    expect(s).toMatchObject({ depositApplied: 0, extraDamage: 5_000, chargeTotal: s.rentFinal });
  });
});
describe('numbers and documents', () => {
  it('numbers contracts and receipts', () => {
    expect(contractNumber(new Date('2026-12-12T00:00:00Z'), 'ab12cd34')).toBe('PV-202612-AB12CD');
    expect(receiptNumber(new Date('2026-12-12T00:00:00Z'), 'ab12cd34-0000')).toBe('RC-202612-AB12CD');
  });
  it('validates CPF and CNPJ check digits, empty allowed', () => {
    expect(validDocument('529.982.247-25')).toBe(true);
    expect(validDocument('11.222.333/0001-81')).toBe(true);
    expect(validDocument('529.982.247-26')).toBe(false);
    expect(validDocument('111.111.111-11')).toBe(false);
    expect(validDocument('123')).toBe(false);
    expect(validDocument('')).toBe(true);
  });
  it('escapes CSV cells and neutralizes formulas', () => {
    const csv = toCsv([{ a: 'x,y', b: '=SUM(A1)', c: 'say "hi"' }], ['a', 'b', 'c']);
    expect(csv).toBe('a,b,c\r\n"x,y",\'=SUM(A1),"say ""hi"""\r\n');
  });
});
describe('reset e-mail', () => {
  it('contains the reset link', () => {
    expect(buildResetEmail('a@b.example', 'c@d.example', 'https://x.example/?reset=abc')).toContain('reset=abc');
  });
});
describe('equipment photo validation', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const webp = new Uint8Array([...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...'WEBP'].map((c) => c.charCodeAt(0))));
  it('accepts jpg, png and webp by magic bytes', () => {
    expect(validatePhoto(png)).toEqual({ ext: 'png', contentType: 'image/png' });
    expect(validatePhoto(jpg).ext).toBe('jpg');
    expect(validatePhoto(webp).ext).toBe('webp');
  });
  it('rejects non-image bytes even with an image name', () => {
    expect(() => validatePhoto(new TextEncoder().encode('not an image'))).toThrow('photo_type_invalid');
    expect(() => validatePhoto(new Uint8Array())).toThrow('photo_empty');
  });
  it('rejects photos over 5 MB', () => {
    const big = new Uint8Array(PHOTO_MAX_BYTES + 1); big.set(png);
    expect(() => validatePhoto(big)).toThrow('photo_too_large');
  });
});
