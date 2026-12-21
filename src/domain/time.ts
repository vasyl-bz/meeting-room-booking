const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** Checks the format and that the day exists, so 2026-02-30 is rejected. */
export function isValidDate(value: string): boolean {
  return DATE_PATTERN.test(value) && toDateString(parseDate(value)) === value;
}

/** Minutes since midnight. */
export function toMinutes(time: string): number {
  const match = TIME_PATTERN.exec(time);
  if (!match) {
    throw new RangeError(`Invalid time: ${time}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function fromMinutes(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Local calendar date. toISOString() would give the UTC date instead. */
export function toDateString(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local time with seconds dropped. */
export function toTimeString(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function addDays(date: string, days: number): string {
  const result = parseDate(date);
  result.setDate(result.getDate() + days);
  return toDateString(result);
}

/** Local midnight of the given date. */
export function parseDate(value: string): Date {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new RangeError(`Invalid date: ${value}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}
