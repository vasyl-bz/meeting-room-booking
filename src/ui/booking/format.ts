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
  return capitalize(fullDateFormat.format(parseDate(date)));
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long' });

export const WEEKDAYS = [
  { short: 'Пн', long: 'Понедельник' },
  { short: 'Вт', long: 'Вторник' },
  { short: 'Ср', long: 'Среда' },
  { short: 'Чт', long: 'Четверг' },
  { short: 'Пт', long: 'Пятница' },
  { short: 'Сб', long: 'Суббота' },
  { short: 'Вс', long: 'Воскресенье' },
];

/** For example, "Март 2026" */
export function formatMonth(date: string): string {
  return `${capitalize(monthFormat.format(parseDate(date)))} ${date.slice(0, 4)}`;
}

/** For example, "11.03.2026" */
export function formatNumericDate(date: string): string {
  return date.split('-').reverse().join('.');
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
