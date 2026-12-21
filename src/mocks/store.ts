import { z } from 'zod';
import { bookingListSchema } from '../api/contract';
import type { Booking } from '../domain/booking';
import { findConflict } from '../domain/rules';
import { isValidDate, toDateString } from '../domain/time';
import { createSeedBookings, isSeedBooking } from './seed';

const STORAGE_KEY = 'meeting-room-booking:mock';

const stateSchema = z.object({
  /** Day the seed bookings were calculated for. */
  seededOn: z.string().refine(isValidDate),
  bookings: bookingListSchema,
});

type State = z.infer<typeof stateSchema>;

export type MockStorage = Pick<Storage, 'getItem' | 'setItem'>;
export type BookingStore = ReturnType<typeof createBookingStore>;

/**
 * Keeps the mock server's bookings. The storage is read on every access, so browser
 * tabs see each other's changes. If it is missing or full, data stays in memory.
 */
export function createBookingStore(now: () => Date, storage?: MockStorage) {
  let memory: State | undefined;
  let useStorage = storage !== undefined;

  function save(state: State): void {
    memory = state;
    if (!useStorage) {
      return;
    }
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      useStorage = false;
    }
  }

  function read(): State | undefined {
    if (!useStorage) {
      return memory;
    }
    try {
      const raw = storage?.getItem(STORAGE_KEY);
      return raw ? stateSchema.parse(JSON.parse(raw)) : undefined;
    } catch {
      // Corrupted data: start again from the seeds.
      return undefined;
    }
  }

  /** Returns the bookings, creating or refreshing the seeds when needed. */
  function load(): Booking[] {
    const today = toDateString(now());
    const state = read();
    if (state?.seededOn === today) {
      return state.bookings;
    }

    // A new day moves the seeds. Bookings made by the user stay and take priority.
    const kept = (state?.bookings ?? []).filter((booking) => !isSeedBooking(booking));
    const seeds = createSeedBookings(today).filter((seed) => !findConflict(seed, kept));
    const bookings = [...kept, ...seeds];
    save({ seededOn: today, bookings });
    return bookings;
  }

  function replaceAll(bookings: Booking[]): void {
    save({ seededOn: toDateString(now()), bookings });
  }

  return {
    all: load,
    find: (id: string) => load().find((booking) => booking.id === id),
    add: (booking: Booking) => replaceAll([...load(), booking]),
    update: (booking: Booking) =>
      replaceAll(load().map((current) => (current.id === booking.id ? booking : current))),
    remove: (id: string) => replaceAll(load().filter((booking) => booking.id !== id)),
    reset: () => replaceAll(createSeedBookings(toDateString(now()))),
  };
}
