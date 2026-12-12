import { describe, expect, it } from 'vitest';
import { chargeState, derivedStatus, overlaps, rentalDays, splitInstallments, validatePhoto, PHOTO_MAX_BYTES } from '../src/lib/domain';
import { buildResetEmail } from '../src/worker/index';

describe('rental period', () => {
  it('counts partial days as a full day', () => {
    expect(rentalDays('2026-12-12T08:00:00Z', '2026-12-14T09:00:00Z')).toBe(3);
  });
  it('rejects inverted periods', () => {
    expect(() => rentalDays('2026-12-14T08:00:00Z', '2026-12-12T08:00:00Z')).toThrow();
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
  it('rejects more than 12 installments', () => expect(() => splitInstallments(1000, 13)).toThrow());
  it('tracks partial payment', () => {
    expect(chargeState(1000, 0)).toBe('aberta');
    expect(chargeState(1000, 400)).toBe('parcial');
    expect(chargeState(1000, 1000)).toBe('paga');
  });
});
describe('yard status', () => {
  const now = new Date('2026-12-12T12:00:00Z');
  it('shows late shadow after expected return', () => {
    expect(derivedStatus('galpao', { status: 'retirada', ends_at: '2026-12-11T12:00:00Z' }, now)).toBe('atrasado');
    expect(derivedStatus('galpao', { status: 'retirada', ends_at: '2026-12-13T12:00:00Z' }, now)).toBe('rua');
    expect(derivedStatus('oficina', { status: 'reservada', ends_at: '2026-12-13T12:00:00Z' }, now)).toBe('oficina');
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
