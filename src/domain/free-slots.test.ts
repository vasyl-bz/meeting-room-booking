import { describe, expect, it } from 'vitest';
import type { Booking } from './booking';
import { getFreeSlots } from './free-slots';

const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const NOON = new Date(2026, 2, 10, 12, 0);

const book = (start: string, end: string, date = TOMORROW): Booking => ({
  id: `${date}-${start}`,
  date,
  start,
  end,
});

/** Compact form: "09:00-09:30", with "!" for a slot that cannot be booked. */
const slots = (bookings: Booking[], date = TOMORROW, now = NOON) =>
  getFreeSlots(date, bookings, now).map(
    ({ start, end, bookable }) => `${start}-${end}${bookable ? '' : '!'}`,
  );

describe('future day', () => {
  it('splits an empty day into 18 half-hour slots', () => {
    expect(slots([])).toEqual([
      '09:00-09:30', '09:30-10:00', '10:00-10:30', '10:30-11:00', '11:00-11:30', '11:30-12:00',
      '12:00-12:30', '12:30-13:00', '13:00-13:30', '13:30-14:00', '14:00-14:30', '14:30-15:00',
      '15:00-15:30', '15:30-16:00', '16:00-16:30', '16:30-17:00', '17:00-17:30', '17:30-18:00',
    ]);
  });

  it('returns the gaps of a partly booked day, whatever the list order', () => {
    expect(slots([book('14:00', '16:00'), book('16:00', '17:30'), book('10:00', '12:00'), book('12:00', '13:00')])).toEqual([
      '09:00-09:30', '09:30-10:00',
      '13:00-13:30', '13:30-14:00',
      '17:30-18:00',
    ]);
  });

  it('returns nothing for a fully booked day', () => {
    expect(
      slots([
        book('09:00', '11:00'),
        book('11:00', '13:00'),
        book('13:00', '15:00'),
        book('15:00', '17:00'),
        book('17:00', '18:00'),
      ]),
    ).toEqual([]);
  });

  it('ignores bookings on other dates', () => {
    expect(slots([book('09:00', '11:00', '2026-03-12')])).toHaveLength(18);
  });
});

describe('gap length', () => {
  // Everything after the gap is taken, so only the gap at 09:00 is left.
  const gapUntil = (end: string) => slots([book(end, '18:00')]);

  it('adds the remainder to the last slot', () => {
    expect(gapUntil('09:45')).toEqual(['09:00-09:45']);
    expect(gapUntil('10:15')).toEqual(['09:00-09:30', '09:30-10:15']);
  });

  it('allows a gap of exactly 30 minutes', () => {
    expect(gapUntil('09:30')).toEqual(['09:00-09:30']);
  });

  it('marks shorter gaps as not bookable', () => {
    expect(gapUntil('09:29')).toEqual(['09:00-09:29!']);
    expect(gapUntil('09:15')).toEqual(['09:00-09:15!']);
  });
});

describe('time that has passed', () => {
  const today = (hours: number, minutes: number, bookings: Booking[] = []) =>
    slots(bookings, TODAY, new Date(2026, 2, 10, hours, minutes));

  it('returns nothing for a past day', () => {
    expect(slots([], '2026-03-09')).toEqual([]);
  });

  it('shows the whole day before opening', () => {
    expect(today(7, 30)).toHaveLength(18);
  });

  it('starts from the current minute when it is on the 15-minute step', () => {
    expect(today(17, 0)).toEqual(['17:00-17:30', '17:30-18:00']);
  });

  it('otherwise starts from the next 15-minute step', () => {
    expect(today(16, 46)).toEqual(['17:00-17:30', '17:30-18:00']);
    expect(today(16, 31)).toEqual(['16:45-17:15', '17:15-18:00']);
  });

  it('starts after a booking in progress', () => {
    expect(today(16, 10, [book('16:00', '17:00', TODAY)])).toEqual(['17:00-17:30', '17:30-18:00']);
  });

  it('marks the end of the day as not bookable when too little time is left', () => {
    expect(today(17, 31)).toEqual(['17:45-18:00!']);
  });

  it('returns nothing after closing', () => {
    expect(today(18, 0)).toEqual([]);
  });
});
