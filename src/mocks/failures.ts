import {
  MIN_DURATION_MINUTES,
  TIME_STEP_MINUTES,
  WORK_DAY_END,
  WORK_DAY_START,
  type Booking,
  type BookingInput,
} from '../domain/booking';
import { findConflict, validateBooking } from '../domain/rules';
import { fromMinutes, toMinutes } from '../domain/time';

/** Failures that can be switched on to demonstrate error handling. */
export interface FailureState {
  /** Someone else takes the time just before the next save. Turns itself off. */
  conflictOnNextSave: boolean;
  /** Loading bookings fails until this is turned off. */
  loadingError: boolean;
}

export type FailureSwitches = ReturnType<typeof createFailureSwitches>;

const ALL_OFF: FailureState = { conflictOnNextSave: false, loadingError: false };

/** Kept in memory only, so a page reload turns everything off. */
export function createFailureSwitches() {
  let state = ALL_OFF;
  const listeners = new Set<() => void>();

  function set(changes: Partial<FailureState>): void {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  }

  return {
    get: () => state,
    set,
    reset: () => set(ALL_OFF),
    /** Calls the listener after every change. Returns a function that stops it. */
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Finds a valid booking for someone else that overlaps the requested time but no
 * existing booking. Returns undefined if there is none, for example when only the
 * title of a booking changes.
 */
export function findCompetingSlot(
  requested: BookingInput,
  bookings: readonly Booking[],
  now: Date,
): BookingInput | undefined {
  const { date, start, end } = requested;
  const candidates: BookingInput[] = [{ date, start, end }];

  const lastStart = toMinutes(WORK_DAY_END) - MIN_DURATION_MINUTES;
  for (let from = toMinutes(WORK_DAY_START); from <= lastStart; from += TIME_STEP_MINUTES) {
    candidates.push({
      date,
      start: fromMinutes(from),
      end: fromMinutes(from + MIN_DURATION_MINUTES),
    });
  }

  return candidates.find(
    (candidate) =>
      findConflict(candidate, [{ ...requested, id: 'requested' }]) !== undefined &&
      validateBooking(candidate, { now, bookings }).length === 0,
  );
}
