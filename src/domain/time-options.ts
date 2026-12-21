import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  TIME_STEP_MINUTES,
  WORK_DAY_END,
  WORK_DAY_START,
} from './booking';
import { validateBooking, type ValidationContext } from './rules';
import { fromMinutes, toMinutes } from './time';

export interface TimeOption {
  time: string;
  available: boolean;
}

/** A start is available if at least the shortest booking fits after it. */
export function getStartOptions(date: string, context: ValidationContext): TimeOption[] {
  const last = toMinutes(WORK_DAY_END) - MIN_DURATION_MINUTES;
  return timesBetween(toMinutes(WORK_DAY_START), last).map((minutes) => {
    const start = fromMinutes(minutes);
    const end = fromMinutes(minutes + MIN_DURATION_MINUTES);
    return { time: start, available: isAllowed({ date, start, end }, context) };
  });
}

/** Ends that give an allowed duration. Those that run into another booking are unavailable. */
export function getEndOptions(
  date: string,
  start: string,
  context: ValidationContext,
): TimeOption[] {
  const from = toMinutes(start);
  const last = Math.min(from + MAX_DURATION_MINUTES, toMinutes(WORK_DAY_END));
  return timesBetween(from + MIN_DURATION_MINUTES, last).map((minutes) => {
    const end = fromMinutes(minutes);
    return { time: end, available: isAllowed({ date, start, end }, context) };
  });
}

/**
 * Returns the end for a new start: the wanted duration, or less if the next booking or
 * closing time comes earlier. If not even the shortest booking fits, the wanted
 * duration is kept, and the rules explain what is wrong.
 */
export function fitEnd(
  date: string,
  start: string,
  wantedMinutes: number,
  { bookings, editingId }: Pick<ValidationContext, 'bookings' | 'editingId'>,
): string {
  const from = toMinutes(start);
  const wanted = Math.min(from + wantedMinutes, toMinutes(WORK_DAY_END));
  const nextStarts = bookings
    .filter((booking) => booking.date === date && booking.id !== editingId && booking.end > start)
    .map((booking) => toMinutes(booking.start));
  const limit = Math.min(wanted, ...nextStarts);

  return fromMinutes(limit - from >= MIN_DURATION_MINUTES ? limit : wanted);
}

function isAllowed(
  slot: { date: string; start: string; end: string },
  context: ValidationContext,
): boolean {
  return validateBooking(slot, context).length === 0;
}

/** Times on the 15-minute step within the range, both ends included. */
function timesBetween(from: number, to: number): number[] {
  const first = Math.ceil(from / TIME_STEP_MINUTES) * TIME_STEP_MINUTES;
  const count = Math.max(0, Math.floor((to - first) / TIME_STEP_MINUTES) + 1);
  return Array.from({ length: count }, (_, index) => first + index * TIME_STEP_MINUTES);
}
