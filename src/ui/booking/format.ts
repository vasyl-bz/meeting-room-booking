import type { Booking } from '../../domain/booking';
import { parseDate } from '../../domain/time';

const fullDateFormat = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const shortDateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });

/** For example, "Среда, 11 марта 2026 г." */
export function formatFullDate(date: string): string {
  const text = fullDateFormat.format(parseDate(date));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** For example, "11 марта" */
export function formatShortDate(date: string): string {
  return shortDateFormat.format(parseDate(date));
}

export function getTitle(booking: Booking): string {
  return booking.title ?? 'Без названия';
}

export function formatTimeRange({ start, end }: { start: string; end: string }): string {
  return `${start}–${end}`;
}
