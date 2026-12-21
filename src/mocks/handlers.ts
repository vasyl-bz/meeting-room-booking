import { delay, http, HttpResponse } from 'msw';
import type { z } from 'zod';
import {
  createBookingSchema,
  updateBookingSchema,
  type ErrorBody,
} from '../api/contract';
import type { Booking, BookingInput } from '../domain/booking';
import { isOwn, isPast, validateBooking, type Violation } from '../domain/rules';
import { isValidDate } from '../domain/time';
import { findCompetingSlot, type FailureSwitches } from './failures';
import type { BookingStore } from './store';

interface MockServerOptions {
  store: BookingStore;
  failures: FailureSwitches;
  now: () => Date;
  delayMs: number;
}

/** The leading * makes the handlers work with any API origin. */
const COLLECTION = '*/api/bookings';
const ITEM = '*/api/bookings/:id';

export function createHandlers({ store, failures, now, delayMs }: MockServerOptions) {
  const wait = () => (delayMs > 0 ? delay(delayMs) : undefined);

  /** Applies the business rules, then the simulated conflict. */
  function rejectSave(input: BookingInput, editingId?: string) {
    const violations = validateBooking(input, {
      now: now(),
      bookings: store.all(),
      ...(editingId !== undefined && { editingId }),
    });
    const invalid = violations.filter(({ code }) => code !== 'OVERLAP');
    if (invalid.length > 0) {
      return validationError(invalid);
    }
    if (violations.length > 0) {
      return conflictError();
    }

    if (failures.get().conflictOnNextSave) {
      const competing = findCompetingSlot(input, store.all(), now());
      if (competing) {
        failures.set({ conflictOnNextSave: false });
        store.add({
          ...competing,
          id: crypto.randomUUID(),
          title: 'Срочная встреча',
          canEdit: false,
        });
        return conflictError();
      }
    }
    return undefined;
  }

  /** Checks that the booking exists (404), belongs to the user (403) and has not started (422). */
  function findEditable(id: string): { booking: Booking } | { rejection: Response } {
    const booking = store.find(id);
    if (!booking) {
      return { rejection: errorResponse(404, { code: 'NOT_FOUND', message: 'Booking not found' }) };
    }
    if (!isOwn(booking)) {
      return {
        rejection: errorResponse(403, {
          code: 'FORBIDDEN',
          message: 'Booking belongs to another user',
        }),
      };
    }
    if (isPast(booking, now())) {
      return {
        rejection: errorResponse(422, {
          code: 'ALREADY_STARTED',
          message: 'Booking has already started',
        }),
      };
    }
    return { booking };
  }

  return [
    http.get(COLLECTION, async ({ request }) => {
      // The app tries twice before it shows the error, so do not slow it down further.
      if (!failures.get().loadingError) {
        await wait();
      }
      if (failures.get().loadingError) {
        return errorResponse(500, { code: 'SERVER_ERROR', message: 'Simulated failure' });
      }
      const range = readRange(new URL(request.url).searchParams);
      if (!range) {
        return validationError([]);
      }
      return HttpResponse.json(
        store
          .all()
          .filter(({ date }) => range.from <= date && date <= range.to)
          .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)),
      );
    }),

    http.post(COLLECTION, async ({ request }) => {
      await wait();
      const body = await readBody(request, createBookingSchema);
      if (!body) {
        return validationError([]);
      }
      const input = normalizeTitle(body);
      const rejection = rejectSave(input);
      if (rejection) {
        return rejection;
      }
      const booking: Booking = { ...input, id: crypto.randomUUID(), canEdit: true };
      store.add(booking);
      return HttpResponse.json(booking, { status: 201 });
    }),

    http.patch<{ id: string }>(ITEM, async ({ request, params }) => {
      await wait();
      const found = findEditable(params.id);
      if ('rejection' in found) {
        return found.rejection;
      }
      const changes = await readBody(request, updateBookingSchema);
      if (!changes) {
        return validationError([]);
      }
      const updated = normalizeTitle({ ...found.booking, ...changes });
      const rejection = rejectSave(updated, updated.id);
      if (rejection) {
        return rejection;
      }
      store.update(updated);
      return HttpResponse.json(updated);
    }),

    http.delete<{ id: string }>(ITEM, async ({ params }) => {
      await wait();
      const found = findEditable(params.id);
      if ('rejection' in found) {
        return found.rejection;
      }
      store.remove(found.booking.id);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}

/** Reads either ?date= or ?from=&to=, both ends included. Returns undefined if it is invalid. */
function readRange(params: URLSearchParams): { from: string; to: string } | undefined {
  const date = params.get('date');
  const from = params.get('from');
  const to = params.get('to');
  if (date !== null) {
    const isAlone = from === null && to === null;
    return isAlone && isValidDate(date) ? { from: date, to: date } : undefined;
  }
  if (from === null || to === null || !isValidDate(from) || !isValidDate(to) || from > to) {
    return undefined;
  }
  return { from, to };
}

/** Returns undefined for malformed JSON or a body that does not match the schema. */
async function readBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<z.infer<Schema> | undefined> {
  const json: unknown = await request.json().catch(() => undefined);
  return schema.safeParse(json).data;
}

/** Trims the title and drops it when nothing is left. */
function normalizeTitle<Input extends BookingInput>({ title, ...rest }: Input) {
  const trimmed = title?.trim();
  return trimmed ? { ...rest, title: trimmed } : rest;
}

function errorResponse(status: number, body: ErrorBody): Response {
  return HttpResponse.json(body, { status });
}

function validationError(violations: Violation[]): Response {
  return errorResponse(422, {
    code: 'VALIDATION',
    message: 'Booking breaks the rules',
    violations,
  });
}

function conflictError(): Response {
  return errorResponse(409, { code: 'CONFLICT', message: 'Time is already taken' });
}
