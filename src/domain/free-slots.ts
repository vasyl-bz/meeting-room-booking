import {
  MIN_DURATION_MINUTES,
  TIME_STEP_MINUTES,
  WORK_DAY_END,
  WORK_DAY_START,
  type Booking,
} from './booking';
import { fromMinutes, toDateString, toMinutes, toTimeString } from './time';

export interface FreeSlot {
  start: string;
  end: string;
  /** False when the whole gap is shorter than the shortest booking. */
  bookable: boolean;
}

/**
 * Splits the free time of a day into slots of 30 minutes. The last slot of each gap
 * also takes the remainder. Time that has already passed is left out.
 */
export function getFreeSlots(date: string, bookings: readonly Booking[], now: Date): FreeSlot[] {
  const dayEnd = toMinutes(WORK_DAY_END);
  const slots: FreeSlot[] = [];
  let cursor = getFirstFreeMinute(date, now);

  const dayBookings = bookings
    .filter((booking) => booking.date === date)
    .sort((a, b) => a.start.localeCompare(b.start));

  for (const booking of dayBookings) {
    slots.push(...splitGap(cursor, Math.min(toMinutes(booking.start), dayEnd)));
    cursor = Math.max(cursor, toMinutes(booking.end));
  }
  slots.push(...splitGap(cursor, dayEnd));

  return slots;
}

function getFirstFreeMinute(date: string, now: Date): number {
  const today = toDateString(now);
  if (date < today) {
    return toMinutes(WORK_DAY_END);
  }
  const dayStart = toMinutes(WORK_DAY_START);
  if (date > today) {
    return dayStart;
  }
  const nextStep =
    Math.ceil(toMinutes(toTimeString(now)) / TIME_STEP_MINUTES) * TIME_STEP_MINUTES;
  return Math.max(dayStart, nextStep);
}

function splitGap(start: number, end: number): FreeSlot[] {
  if (start >= end) {
    return [];
  }
  const count = Math.max(1, Math.floor((end - start) / MIN_DURATION_MINUTES));
  const bookable = end - start >= MIN_DURATION_MINUTES;

  return Array.from({ length: count }, (_, index) => {
    const slotStart = start + index * MIN_DURATION_MINUTES;
    const slotEnd = index === count - 1 ? end : slotStart + MIN_DURATION_MINUTES;
    return { start: fromMinutes(slotStart), end: fromMinutes(slotEnd), bookable };
  });
}
