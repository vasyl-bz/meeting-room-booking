import {
  MAX_DURATION_MINUTES,
  MAX_TITLE_LENGTH,
  MIN_DURATION_MINUTES,
  WORK_DAY_END,
  WORK_DAY_START,
  type Booking,
  type BookingInput,
} from './booking';
import { toDateString, toMinutes, toTimeString } from './time';

export type ViolationCode =
  | 'DATE_IN_PAST'
  | 'START_IN_PAST'
  | 'BEFORE_OPENING'
  | 'AFTER_CLOSING'
  | 'END_NOT_AFTER_START'
  | 'TOO_SHORT'
  | 'TOO_LONG'
  | 'OVERLAP'
  | 'TITLE_TOO_LONG';

export interface Violation {
  code: ViolationCode;
  field: 'date' | 'start' | 'end' | 'title';
}

export interface ValidationContext {
  now: Date;
  /** Known bookings. Those on other dates are ignored. */
  bookings: readonly Booking[];
  /** Id of the booking being edited, so that it does not conflict with itself. */
  editingId?: string;
}

/**
 * Checks every business rule and returns all violations; an empty array means valid.
 * Expects well-formed dates and times: the format is checked where data enters the app.
 */
export function validateBooking(input: BookingInput, context: ValidationContext): Violation[] {
  const violations: Violation[] = [];
  const start = toMinutes(input.start);
  const end = toMinutes(input.end);

  if (input.date < toDateString(context.now)) {
    violations.push({ code: 'DATE_IN_PAST', field: 'date' });
  } else if (isPast(input, context.now)) {
    violations.push({ code: 'START_IN_PAST', field: 'start' });
  }

  if (start < toMinutes(WORK_DAY_START)) {
    violations.push({ code: 'BEFORE_OPENING', field: 'start' });
  }
  if (end > toMinutes(WORK_DAY_END)) {
    violations.push({ code: 'AFTER_CLOSING', field: 'end' });
  }

  if (start >= end) {
    violations.push({ code: 'END_NOT_AFTER_START', field: 'end' });
  } else {
    // Duration and overlap make sense only for a real interval.
    if (end - start < MIN_DURATION_MINUTES) {
      violations.push({ code: 'TOO_SHORT', field: 'end' });
    }
    if (end - start > MAX_DURATION_MINUTES) {
      violations.push({ code: 'TOO_LONG', field: 'end' });
    }
    if (findConflict(input, context.bookings, context.editingId)) {
      violations.push({ code: 'OVERLAP', field: 'start' });
    }
  }

  if ((input.title ?? '').trim().length > MAX_TITLE_LENGTH) {
    violations.push({ code: 'TITLE_TOO_LONG', field: 'title' });
  }

  return violations;
}

/** Returns the earliest booking that overlaps the interval. Touching ones do not. */
export function findConflict(
  input: Pick<BookingInput, 'date' | 'start' | 'end'>,
  bookings: readonly Booking[],
  editingId?: string,
): Booking | undefined {
  // HH:mm strings are zero-padded, so they compare correctly as text.
  return bookings
    .filter(
      (booking) =>
        booking.id !== editingId &&
        booking.date === input.date &&
        booking.start < input.end &&
        input.start < booking.end,
    )
    .sort((a, b) => a.start.localeCompare(b.start))[0];
}

/**
 * True once the starting minute is over, so a booking in progress is past too.
 * The current minute itself can still be booked.
 */
export function isPast(slot: Pick<BookingInput, 'date' | 'start'>, now: Date): boolean {
  const today = toDateString(now);
  return slot.date < today || (slot.date === today && slot.start < toTimeString(now));
}

/** True once the booking is over; until then a booking that has started is in progress. */
export function hasEnded(slot: Pick<BookingInput, 'date' | 'end'>, now: Date): boolean {
  const today = toDateString(now);
  return slot.date < today || (slot.date === today && slot.end <= toTimeString(now));
}

/** A booking without the canEdit field counts as the user's own. */
export function isOwn(booking: Booking): boolean {
  return booking.canEdit !== false;
}

/** Whether the booking can be changed or deleted. */
export function isEditable(booking: Booking, now: Date): boolean {
  return isOwn(booking) && !isPast(booking, now);
}
