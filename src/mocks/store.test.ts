import { describe, expect, it } from 'vitest';
import type { Booking } from '../domain/booking';
import { getFreeSlots } from '../domain/free-slots';
import { isEditable, validateBooking } from '../domain/rules';
import { createBookingStore, type MockStorage } from './store';

const at = (day: number, hours = 12, minutes = 0) => new Date(2026, 2, day, hours, minutes);

function createStorage(initial?: string): MockStorage {
  let value = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_, next) => {
      value = next;
    },
  };
}

const ownBooking: Booking = {
  id: 'mine',
  date: '2026-03-11',
  start: '12:30',
  end: '13:30',
  canEdit: true,
};

describe('seed bookings', () => {
  it.each([
    ['just after midnight', at(10, 0, 1)],
    ['at noon', at(10, 12, 0)],
    ['just before midnight', at(10, 23, 59)],
  ])('are valid and usable %s', (_, now) => {
    const seeds = createBookingStore(() => now).all();

    for (const seed of seeds) {
      const [year = 0, month = 0, day = 0] = seed.date.split('-').map(Number);
      const morning = new Date(year, month - 1, day);
      const others = seeds.filter(({ id }) => id !== seed.id);
      expect(validateBooking(seed, { now: morning, bookings: others }), seed.id).toEqual([]);
    }
    expect(new Set(seeds.map(({ id }) => id)).size).toBe(seeds.length);

    const tomorrow = seeds.filter(({ date }) => date === '2026-03-11');
    expect(tomorrow.some((seed) => isEditable(seed, now))).toBe(true);
    expect(tomorrow.some((seed) => seed.canEdit === false)).toBe(true);

    expect(seeds.filter(({ date }) => date === '2026-03-12')).toEqual([]);
    expect(getFreeSlots('2026-03-13', seeds, now)).toEqual([]);
  });
});

describe('storage', () => {
  it('keeps bookings after a reload', () => {
    const storage = createStorage();
    createBookingStore(() => at(10), storage).add(ownBooking);

    expect(createBookingStore(() => at(10), storage).find('mine')).toEqual(ownBooking);
  });

  it.each(['{broken', '{"seededOn":"2026-03-10"}', '[]', '{"seededOn":"2026-03-10","bookings":[{}]}'])(
    'starts again from the seeds when the data is %s',
    (data) => {
      const store = createBookingStore(() => at(10), createStorage(data));
      expect(store.all()).toEqual(createBookingStore(() => at(10)).all());
    },
  );

  it('keeps changes in memory when the storage is full', () => {
    const store = createBookingStore(() => at(10), {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    store.add(ownBooking);

    expect(store.find('mine')).toEqual(ownBooking);
  });
});

describe('new day', () => {
  it('moves the seeds, keeps the user\'s bookings and skips overlapping seeds', () => {
    let now = at(10);
    const store = createBookingStore(() => now, createStorage());
    // The seed of day 0 at 13:00-14:30 will overlap this one tomorrow.
    store.add(ownBooking);
    store.remove('seed_1_1');

    now = at(11);

    expect(store.find('mine')).toEqual(ownBooking);
    expect(store.find('seed_0_1')?.date).toBe('2026-03-11');
    expect(store.find('seed_0_3')).toBeUndefined();
    expect(store.find('seed_1_1')?.date).toBe('2026-03-12');
  });
});

it('reset removes the user\'s bookings and restores the seeds', () => {
  const store = createBookingStore(() => at(10));
  const seeds = store.all();
  store.add(ownBooking);
  store.remove('seed_1_1');

  store.reset();

  expect(store.all()).toEqual(seeds);
});
