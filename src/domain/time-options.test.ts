import { describe, expect, it } from 'vitest';
import type { Booking } from './booking';
import { fitEnd, getEndOptions, getStartOptions, type TimeOption } from './time-options';

const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const now = new Date(2026, 2, 10, 12, 0);

const book = (id: string, start: string, end: string): Booking => ({ id, date: TOMORROW, start, end });
const available = (options: TimeOption[]) =>
  options.filter((option) => option.available).map(({ time }) => time);

describe('getStartOptions', () => {
  it('offers 09:00 to 17:30 in 15-minute steps', () => {
    const options = getStartOptions(TOMORROW, { now, bookings: [] });

    expect(options).toHaveLength(35);
    expect(options[0]).toEqual({ time: '09:00', available: true });
    expect(options[1]?.time).toBe('09:15');
    expect(options.at(-1)).toEqual({ time: '17:30', available: true });
  });

  it('disables starts with less than 30 minutes before the next booking', () => {
    const bookings = [book('a', '10:00', '17:00')];

    expect(available(getStartOptions(TOMORROW, { now, bookings }))).toEqual([
      '09:00', '09:15', '09:30', '17:00', '17:15', '17:30',
    ]);
  });

  it('disables past times today', () => {
    expect(available(getStartOptions(TODAY, { now, bookings: [] }))[0]).toBe('12:00');
  });

  it('keeps the time of the booking being edited available', () => {
    const bookings = [book('own', '09:00', '18:00')];

    expect(available(getStartOptions(TOMORROW, { now, bookings, editingId: 'own' }))).toHaveLength(35);
  });
});

describe('getEndOptions', () => {
  it('offers 30 minutes to 2 hours', () => {
    expect(available(getEndOptions(TOMORROW, '10:00', { now, bookings: [] }))).toEqual([
      '10:30', '10:45', '11:00', '11:15', '11:30', '11:45', '12:00',
    ]);
  });

  it('stops at closing time', () => {
    expect(available(getEndOptions(TOMORROW, '17:15', { now, bookings: [] }))).toEqual(['17:45', '18:00']);
  });

  it('disables ends inside or after the next booking, but allows touching it', () => {
    const bookings = [book('a', '11:00', '11:30')];

    expect(available(getEndOptions(TOMORROW, '10:00', { now, bookings }))).toEqual([
      '10:30', '10:45', '11:00',
    ]);
  });

  it('stays on the 15-minute step after an unusual start', () => {
    expect(getEndOptions(TOMORROW, '16:07', { now, bookings: [] }).map(({ time }) => time)).toEqual([
      '16:45', '17:00', '17:15', '17:30', '17:45', '18:00',
    ]);
  });
});

describe('fitEnd', () => {
  const bookings = [book('next', '11:00', '12:00')];

  it.each([
    ['keeps the duration when there is room', '09:00', 60, '10:00'],
    ['may touch the next booking', '10:00', 60, '11:00'],
    ['shortens before the next booking', '10:15', 60, '11:00'],
    ['shortens at closing time', '17:15', 60, '18:00'],
    ['works from an unusual start', '10:07', 60, '11:00'],
    ['keeps the duration when nothing fits', '10:45', 60, '11:45'],
    ['keeps the duration inside another booking', '11:15', 60, '12:15'],
  ])('%s', (_, start, minutes, expected) => {
    expect(fitEnd(TOMORROW, start, minutes, { bookings })).toBe(expected);
  });

  it('ignores the booking being edited and other dates', () => {
    expect(fitEnd(TOMORROW, '10:30', 60, { bookings, editingId: 'next' })).toBe('11:30');
    expect(fitEnd('2026-03-12', '10:30', 60, { bookings })).toBe('11:30');
  });
});
