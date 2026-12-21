import { addDays, parseDate, toDateString } from '../../domain/time';

const WEEKS_SHOWN = 6;

/** Monday of the week with the date. */
export function startOfWeek(date: string): string {
  const daysSinceMonday = (parseDate(date).getDay() + 6) % 7;
  return addDays(date, -daysSinceMonday);
}

/** Seven days from Monday to Sunday. */
export function getWeek(date: string): string[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, day) => addDays(monday, day));
}

/** Moves by whole months and keeps the day, or takes the last one of a shorter month. */
export function addMonths(date: string, months: number): string {
  const source = parseDate(date);
  const lastDay = new Date(source.getFullYear(), source.getMonth() + months + 1, 0);
  const day = Math.min(source.getDate(), lastDay.getDate());
  return toDateString(new Date(lastDay.getFullYear(), lastDay.getMonth(), day));
}

export function isSameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

/** Weeks of the month with the date. Always six, so that the panel keeps its height. */
export function getMonthWeeks(date: string): string[][] {
  const first = startOfWeek(`${date.slice(0, 7)}-01`);
  return Array.from({ length: WEEKS_SHOWN }, (_, week) => getWeek(addDays(first, week * 7)));
}
