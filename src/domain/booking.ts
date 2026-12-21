export interface BookingInput {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Local time, HH:mm. */
  start: string;
  /** Local time, HH:mm. */
  end: string;
  title?: string;
}

export interface Booking extends BookingInput {
  id: string;
  /** Set by the server. False means the booking belongs to someone else. */
  canEdit?: boolean;
}

export const WORK_DAY_START = '09:00';
export const WORK_DAY_END = '18:00';

export const MIN_DURATION_MINUTES = 30;
export const MAX_DURATION_MINUTES = 120;

/** Step of the time choices offered in the UI. The rules accept any minute. */
export const TIME_STEP_MINUTES = 15;

export const MAX_TITLE_LENGTH = 100;
