import { z } from 'zod';
import type { BookingInput } from '../../domain/booking';
import { validateBooking, type ValidationContext } from '../../domain/rules';
import { isValidDate, isValidTime } from '../../domain/time';
import { violationMessages } from './error-messages';

/** Empty strings mean that nothing is chosen yet. */
export interface BookingFormValues {
  title: string;
  date: string;
  start: string;
  end: string;
}

/** Checks that the fields are filled in, then applies the business rules. */
export function createBookingFormSchema(context: ValidationContext) {
  return z
    .object({
      title: z.string(),
      date: z.string().refine(isValidDate, 'Укажите дату.'),
      start: z.string().refine(isValidTime, 'Выберите время начала.'),
      end: z.string().refine(isValidTime, 'Выберите время окончания.'),
    })
    .superRefine((values, issues) => {
      if (!isValidDate(values.date) || !isValidTime(values.start) || !isValidTime(values.end)) {
        return;
      }
      for (const { code, field } of validateBooking(values, context)) {
        issues.addIssue({ code: 'custom', path: [field], message: violationMessages[code] });
      }
    });
}

export function toBookingInput({ title, ...rest }: BookingFormValues): BookingInput {
  const trimmed = title.trim();
  return trimmed ? { ...rest, title: trimmed } : rest;
}
