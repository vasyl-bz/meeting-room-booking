/** The first and the last date that can be opened, by URL, arrows or calendar. */
export const MIN_DATE = '2000-01-01';
export const MAX_DATE = '2100-12-31';

export function isWithinLimits(date: string): boolean {
  return MIN_DATE <= date && date <= MAX_DATE;
}

/** Returns the date itself, or the nearest one that can be opened. */
export function clampDate(date: string): string {
  if (date < MIN_DATE) {
    return MIN_DATE;
  }
  return date > MAX_DATE ? MAX_DATE : date;
}
