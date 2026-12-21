import { describe, expect, it } from 'vitest';
import {
  addDays,
  fromMinutes,
  isValidDate,
  isValidTime,
  toDateString,
  toMinutes,
  toTimeString,
} from './time';

describe('format checks', () => {
  it.each(['00:00', '09:05', '23:59'])('accepts time %s', (value) => {
    expect(isValidTime(value)).toBe(true);
  });

  it.each(['24:00', '12:60', '9:00', '09:00:00', ''])('rejects time "%s"', (value) => {
    expect(isValidTime(value)).toBe(false);
  });

  it.each(['2026-12-31', '2028-02-29'])('accepts date %s', (value) => {
    expect(isValidDate(value)).toBe(true);
  });

  it.each(['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-1-5', 'today', ''])(
    'rejects date "%s"',
    (value) => {
      expect(isValidDate(value)).toBe(false);
    },
  );
});

describe('minutes', () => {
  it('converts in both directions', () => {
    expect(toMinutes('09:05')).toBe(545);
    expect(fromMinutes(545)).toBe('09:05');
  });

  it('throws on a malformed time', () => {
    expect(() => toMinutes('9:00')).toThrow(RangeError);
  });
});

describe('local date and time', () => {
  it('keeps the local date just after and just before midnight', () => {
    expect(toDateString(new Date(2026, 2, 5, 0, 5))).toBe('2026-03-05');
    expect(toDateString(new Date(2026, 2, 5, 23, 55))).toBe('2026-03-05');
  });

  it('drops seconds from the time', () => {
    expect(toTimeString(new Date(2026, 2, 5, 9, 7, 59))).toBe('09:07');
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-03-28', 2, '2026-03-30'], // European clock change
    ['2026-03-07', 2, '2026-03-09'], // US clock change
  ])('%s plus %i days is %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});
