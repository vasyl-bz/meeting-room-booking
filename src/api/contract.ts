import { z } from 'zod';
import type { ViolationCode } from '../domain/rules';
import { isValidDate, isValidTime } from '../domain/time';

const dateSchema = z.string().refine(isValidDate, 'Expected YYYY-MM-DD');
const timeSchema = z.string().refine(isValidTime, 'Expected HH:mm');

/** Body of POST /api/bookings. Business rules are checked separately. */
export const createBookingSchema = z.object({
  date: dateSchema,
  start: timeSchema,
  end: timeSchema,
  title: z.string().exactOptional(),
});

/** Body of PATCH /api/bookings/:id. An empty title removes it. */
export const updateBookingSchema = z.object({
  date: dateSchema.exactOptional(),
  start: timeSchema.exactOptional(),
  end: timeSchema.exactOptional(),
  title: z.string().exactOptional(),
});

export const bookingSchema = createBookingSchema.extend({
  id: z.string().min(1),
  canEdit: z.boolean().exactOptional(),
});

export const bookingListSchema = z.array(bookingSchema);

/** The type check fails here if the domain gets a code that the contract lacks. */
const violationCodes = {
  DATE_IN_PAST: 'DATE_IN_PAST',
  START_IN_PAST: 'START_IN_PAST',
  BEFORE_OPENING: 'BEFORE_OPENING',
  AFTER_CLOSING: 'AFTER_CLOSING',
  END_NOT_AFTER_START: 'END_NOT_AFTER_START',
  TOO_SHORT: 'TOO_SHORT',
  TOO_LONG: 'TOO_LONG',
  OVERLAP: 'OVERLAP',
  TITLE_TOO_LONG: 'TITLE_TOO_LONG',
} satisfies { [Code in ViolationCode]: Code };

export const errorBodySchema = z.object({
  code: z.enum([
    'VALIDATION',
    'ALREADY_STARTED',
    'FORBIDDEN',
    'NOT_FOUND',
    'CONFLICT',
    'SERVER_ERROR',
  ]),
  /** For developers only; the UI has its own texts. */
  message: z.string().optional(),
  violations: z
    .array(
      z.object({
        code: z.enum(violationCodes),
        field: z.enum(['date', 'start', 'end', 'title']),
      }),
    )
    .optional(),
});

export type UpdateBookingBody = z.infer<typeof updateBookingSchema>;
export type ErrorBody = z.infer<typeof errorBodySchema>;
