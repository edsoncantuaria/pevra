import { describe, expect, it } from 'vitest';
import { blockedDays, busyRanges, dayKey, daysFrom, nextFreeDay, segmentsFor, type Rental } from '../src/lib/availability';

const rental = (over: Partial<Rental>): Rental => ({ id: 'r1', equipment_id: 'e1', starts_at: '2026-12-22T08:00:00', ends_at: '2026-12-24T18:00:00', status: 'reservada', customer_name: 'Obra', contract_number: 'PV-1', ...over });
const now = new Date('2026-12-21T09:00:00');
const days = daysFrom(new Date(2026, 11, 21), 14);

describe('availability board', () => {
  it('places a reservation bar on the right columns', () => {
    expect(segmentsFor('e1', [rental({})], days, now)).toEqual([{ id: 'r1', col: 2, span: 3, status: 'reservada', label: 'Obra' }]);
  });
  it('ignores cancelled and other equipment', () => {
    expect(segmentsFor('e1', [rental({ status: 'cancelada' }), rental({ id: 'r2', equipment_id: 'e2' })], days, now)).toEqual([]);
  });
  it('keeps a late pickup occupying today', () => {
    const late = rental({ status: 'retirada', starts_at: '2026-12-15T08:00:00', ends_at: '2026-12-18T18:00:00' });
    expect(segmentsFor('e1', [late], days, now)).toEqual([{ id: 'r1', col: 1, span: 1, status: 'atrasada', label: 'Obra' }]);
    expect(blockedDays('e1', [late]).has(dayKey(new Date()))).toBe(true);
  });
  it('blocks calendar days of other rentals but not the one being edited', () => {
    const r = [rental({})];
    expect([...blockedDays('e1', r)].sort()).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
    expect(blockedDays('e1', r, 'r1').size).toBe(0);
    expect(busyRanges('e1', r)).toHaveLength(1);
  });
  it('finds the next free day', () => {
    const r = [rental({ starts_at: '2026-12-21T08:00:00', ends_at: '2026-12-23T18:00:00' })];
    expect(dayKey(nextFreeDay('e1', r, new Date(2026, 11, 21))!)).toBe('2026-12-24');
  });
});
