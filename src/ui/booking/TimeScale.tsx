import { WORK_DAY_END, WORK_DAY_START } from '../../domain/booking';
import { fromMinutes, toDateString, toMinutes, toTimeString } from '../../domain/time';
import { positionOf, rangeOf } from './timeline-scale';

/* Parts of the 09:00–18:00 scale shared by the day and the week. */

const HOURS = Array.from(
  { length: (toMinutes(WORK_DAY_END) - toMinutes(WORK_DAY_START)) / 60 + 1 },
  (_, index) => fromMinutes(toMinutes(WORK_DAY_START) + index * 60),
);

/** Hour labels and lines. Hidden from screen readers: every block states its time. */
export function HourLines({ short = false }: { short?: boolean }) {
  return (
    <div aria-hidden="true">
      {HOURS.map((hour) => (
        <div
          key={hour}
          style={positionOf(hour)}
          className="timeline-at absolute inset-x-0 flex h-0 items-center"
        >
          <span className="absolute text-xs text-muted">
            {hour.slice(0, 2)}
            <span className={short ? 'compact:hidden' : ''}>{hour.slice(2)}</span>
          </span>
          <span className="ml-ruler h-px flex-1 bg-line" />
        </div>
      ))}
    </div>
  );
}

/** Tints the part of the day that is over, so that it does not look free. */
export function ElapsedTime({ date, now }: { date: string; now: Date }) {
  const today = toDateString(now);
  const time = toTimeString(now);
  const end = date < today || time > WORK_DAY_END ? WORK_DAY_END : time;
  if (date > today || end <= WORK_DAY_START) {
    return null;
  }
  return (
    <div
      aria-hidden="true"
      style={rangeOf({ start: WORK_DAY_START, end })}
      className="timeline-block absolute inset-x-0 rounded-block bg-elapsed compact:rounded-md"
    />
  );
}

/** Whether the current time is on the scale. */
export function isWorkingTime(time: string): boolean {
  return time >= WORK_DAY_START && time <= WORK_DAY_END;
}

/** Placed over the hour labels. */
export function CurrentTimeLabel({ time }: { time: string }) {
  return (
    <span className="absolute -ml-1.5 rounded-full bg-ink px-1.5 text-xs leading-5 font-semibold text-page">
      {time}
    </span>
  );
}
