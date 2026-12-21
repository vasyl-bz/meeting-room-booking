import { describe, expect, it } from 'vitest';
import type { Booking, BookingInput } from './booking';
import {
  findConflict,
  hasEnded,
  isEditable,
  isOwn,
  isPast,
  validateBooking,
  type ValidationContext,
} from './rules';

const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const YESTERDAY = '2026-03-09';
const NOW = new Date(2026, 2, 10, 12, 0, 30);

const input = (start: string, end: string, rest: Partial<BookingInput> = {}): BookingInput => ({
  date: TOMORROW,
  start,
  end,
  ...rest,
});

const booking = (id: string, start: string, end: string, rest: Partial<Booking> = {}): Booking => ({
  id,
  date: TOMORROW,
  start,
  end,
  ...rest,
});

const validate = (value: BookingInput, context: Partial<ValidationContext> = {}) =>
  validateBooking(value, { now: NOW, bookings: [], ...context });

describe('working day', () => {
  it('accepts a booking that starts at 09:00', () => {
    expect(validate(input('09:00', '10:00'))).toEqual([]);
  });

  it('accepts a booking that ends at 18:00', () => {
    expect(validate(input('17:00', '18:00'))).toEqual([]);
  });

  it('rejects a start at 08:59', () => {
    expect(validate(input('08:59', '10:00'))).toEqual([{ code: 'BEFORE_OPENING', field: 'start' }]);
  });

  it('rejects an end at 18:01', () => {
    expect(validate(input('17:00', '18:01'))).toEqual([{ code: 'AFTER_CLOSING', field: 'end' }]);
  });
});

describe('order and duration', () => {
  it.each([
    ['equal', '10:00', '10:00'],
    ['reversed', '11:00', '10:00'],
  ])('rejects %s start and end without a duration error', (_, start, end) => {
    expect(validate(input(start, end))).toEqual([{ code: 'END_NOT_AFTER_START', field: 'end' }]);
  });

  it.each([
    ['30 minutes', '10:00', '10:30'],
    ['31 minutes', '10:00', '10:31'],
    ['1 hour 59 minutes', '10:00', '11:59'],
    ['2 hours', '10:00', '12:00'],
  ])('accepts %s', (_, start, end) => {
    expect(validate(input(start, end))).toEqual([]);
  });

  it('rejects 29 minutes', () => {
    expect(validate(input('10:00', '10:29'))).toEqual([{ code: 'TOO_SHORT', field: 'end' }]);
  });

  it('rejects 2 hours 1 minute', () => {
    expect(validate(input('10:00', '12:01'))).toEqual([{ code: 'TOO_LONG', field: 'end' }]);
  });
});

describe('past time', () => {
  it('rejects the previous minute', () => {
    expect(validate(input('11:59', '13:00', { date: TODAY }))).toEqual([
      { code: 'START_IN_PAST', field: 'start' },
    ]);
  });

  it('accepts the current minute, even some seconds into it', () => {
    expect(validate(input('12:00', '13:00', { date: TODAY }))).toEqual([]);
  });

  it('accepts the next minute', () => {
    expect(validate(input('12:01', '13:00', { date: TODAY }))).toEqual([]);
  });

  it('rejects yesterday on the date field only', () => {
    expect(validate(input('15:00', '16:00', { date: YESTERDAY }))).toEqual([
      { code: 'DATE_IN_PAST', field: 'date' },
    ]);
  });

  it('accepts tomorrow at an earlier time of day', () => {
    expect(validate(input('09:00', '10:00'))).toEqual([]);
  });
});

describe('overlap with a booking at 12:00-13:00', () => {
  const bookings = [booking('a', '12:00', '13:00')];

  it.each([
    ['ends where it starts', '11:00', '12:00'],
    ['starts where it ends', '13:00', '14:00'],
  ])('accepts a booking that %s', (_, start, end) => {
    expect(validate(input(start, end), { bookings })).toEqual([]);
  });

  it.each([
    ['is identical', '12:00', '13:00'],
    ['covers it completely', '11:30', '13:30'],
    ['lies inside it', '12:15', '12:45'],
    ['overlaps its start', '11:30', '12:30'],
    ['overlaps its end', '12:30', '13:30'],
    ['shares its start and ends later', '12:00', '13:30'],
    ['shares its end and starts earlier', '11:30', '13:00'],
    ['overlaps by one minute at the start', '11:00', '12:01'],
    ['overlaps by one minute at the end', '12:59', '14:00'],
  ])('rejects a booking that %s', (_, start, end) => {
    expect(validate(input(start, end), { bookings })).toEqual([{ code: 'OVERLAP', field: 'start' }]);
  });

  it('ignores bookings on other dates', () => {
    expect(validate(input('12:00', '13:00', { date: '2026-03-12' }), { bookings })).toEqual([]);
  });

  it('returns the earliest conflicting booking, whatever the list order', () => {
    const unsorted = [booking('late', '13:00', '14:00'), booking('early', '12:00', '13:00')];
    expect(findConflict(input('12:30', '13:30'), unsorted)?.id).toBe('early');
  });
});

describe('editing', () => {
  const bookings = [booking('own', '10:00', '11:00'), booking('next', '11:00', '12:00')];

  it.each([
    ['unchanged', '10:00', '11:00'],
    ['shortened', '10:00', '10:30'],
    ['moved over its old time', '09:30', '10:30'],
  ])('does not conflict with itself when %s', (_, start, end) => {
    expect(validate(input(start, end), { bookings, editingId: 'own' })).toEqual([]);
  });

  it('conflicts with its neighbour', () => {
    expect(validate(input('10:00', '11:15'), { bookings, editingId: 'own' })).toEqual([
      { code: 'OVERLAP', field: 'start' },
    ]);
  });
});

describe('title', () => {
  it('accepts 100 characters, ignoring spaces around them', () => {
    expect(validate(input('10:00', '11:00', { title: `  ${'a'.repeat(100)}  ` }))).toEqual([]);
  });

  it('rejects 101 characters', () => {
    expect(validate(input('10:00', '11:00', { title: 'a'.repeat(101) }))).toEqual([
      { code: 'TITLE_TOO_LONG', field: 'title' },
    ]);
  });
});

it('reports several violations together', () => {
  expect(validate(input('08:00', '18:30', { date: YESTERDAY }))).toEqual([
    { code: 'DATE_IN_PAST', field: 'date' },
    { code: 'BEFORE_OPENING', field: 'start' },
    { code: 'AFTER_CLOSING', field: 'end' },
    { code: 'TOO_LONG', field: 'end' },
  ]);
});

describe('past and editable bookings', () => {
  it.each([
    ['finished today', TODAY, '10:00', true],
    ['in progress', TODAY, '11:59', true],
    ['starting this minute', TODAY, '12:00', false],
    ['later today', TODAY, '12:01', false],
    ['yesterday', YESTERDAY, '17:00', true],
    ['tomorrow', TOMORROW, '09:00', false],
  ])('%s (%s %s): past is %s', (_, date, start, expected) => {
    expect(isPast({ date, start }, NOW)).toBe(expected);
  });

  it.each([
    ['ends next minute', TODAY, '12:01', false],
    ['ends this minute', TODAY, '12:00', true],
    ['yesterday', YESTERDAY, '18:00', true],
    ['tomorrow', TOMORROW, '10:00', false],
  ])('%s (%s %s): has ended is %s', (_, date, end, expected) => {
    expect(hasEnded({ date, end }, NOW)).toBe(expected);
  });

  it.each([
    ['canEdit is missing', {}, true],
    ['canEdit is true', { canEdit: true }, true],
    ['canEdit is false', { canEdit: false }, false],
  ])('future booking when %s', (_, rest, expected) => {
    const value = booking('a', '10:00', '11:00', rest);
    expect(isOwn(value)).toBe(expected);
    expect(isEditable(value, NOW)).toBe(expected);
  });

  it('own past booking is not editable', () => {
    const value = booking('a', '10:00', '11:00', { date: YESTERDAY, canEdit: true });
    expect(isOwn(value)).toBe(true);
    expect(isEditable(value, NOW)).toBe(false);
  });
});
