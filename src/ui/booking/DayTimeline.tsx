import type { ReactNode } from 'react';
import { WORK_DAY_END, WORK_DAY_START, type Booking } from '../../domain/booking';
import type { FreeSlot } from '../../domain/free-slots';
import { fromMinutes, toDateString, toMinutes, toTimeString } from '../../domain/time';
import { BookingBlock } from './BookingBlock';
import { FreeSlotBlock } from './FreeSlotBlock';
import { positionOf, rangeOf } from './timeline-scale';

const WORK_DAY = { start: WORK_DAY_START, end: WORK_DAY_END };
const CURRENT_TIME_ID = 'current-time';

interface DayTimelineProps {
  date: string;
  bookings: readonly Booking[];
  slots: readonly FreeSlot[];
  now: Date;
  onSelectSlot: (slot: FreeSlot) => void;
  onEdit: (booking: Booking) => void;
  onDelete: (booking: Booking) => void;
}

export function DayTimeline({
  date,
  bookings,
  slots,
  now,
  onSelectSlot,
  onEdit,
  onDelete,
}: DayTimelineProps) {
  // One list in time order, so that reading and Tab order follow the day.
  const items = [
    ...bookings.map((booking) => ({
      start: booking.start,
      element: (
        <BookingBlock
          key={booking.id}
          booking={booking}
          now={now}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    })),
    ...slots.map((slot) => ({
      start: slot.start,
      element: <FreeSlotBlock key={`free-${slot.start}`} slot={slot} onSelect={onSelectSlot} />,
    })),
  ].sort((a, b) => a.start.localeCompare(b.start));

  const time = toTimeString(now);
  const today = toDateString(now);
  const isToday = date === today;
  const elapsedUntil = isToday ? time : date < today ? WORK_DAY_END : undefined;

  return (
    <TimelineFrame elapsedUntil={elapsedUntil}>
      <ol aria-label="Расписание" className="absolute inset-y-0 right-0 left-ruler">
        {items.map(({ element }) => element)}
      </ol>
      {isToday && isWorkingTime(time) && <CurrentTimeLine time={time} />}
    </TimelineFrame>
  );
}

const SKELETON = [
  { start: '09:00', end: '10:00' },
  { start: '10:30', end: '12:00' },
  { start: '13:00', end: '14:00' },
];

export function TimelineSkeleton() {
  return (
    <TimelineFrame>
      <div aria-hidden="true" className="absolute inset-y-0 right-0 left-ruler animate-pulse">
        {SKELETON.map((range) => (
          <div
            key={range.start}
            style={rangeOf(range)}
            className="timeline-block absolute inset-x-0 rounded-block bg-past"
          />
        ))}
      </div>
    </TimelineFrame>
  );
}

const HOURS = Array.from(
  { length: (toMinutes(WORK_DAY_END) - toMinutes(WORK_DAY_START)) / 60 + 1 },
  (_, index) => fromMinutes(toMinutes(WORK_DAY_START) + index * 60),
);

interface TimelineFrameProps {
  /** The part of the day before this time is tinted as past. */
  elapsedUntil?: string | undefined;
  children: ReactNode;
}

/** Ruler with hour labels. Hidden from screen readers: every block states its time. */
function TimelineFrame({ elapsedUntil, children }: TimelineFrameProps) {
  return (
    <div className="mt-6 pb-4">
      <div className="timeline-block relative" style={rangeOf(WORK_DAY)}>
        <div aria-hidden="true">
          {elapsedUntil && elapsedUntil > WORK_DAY_START && <ElapsedTime until={elapsedUntil} />}
          {HOURS.map((hour) => (
            <div
              key={hour}
              style={positionOf(hour)}
              className="timeline-at absolute inset-x-0 flex h-0 items-center"
            >
              <span className="absolute text-xs text-muted">{hour}</span>
              <span className="ml-ruler h-px flex-1 bg-line" />
            </div>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}

function ElapsedTime({ until }: { until: string }) {
  const end = until < WORK_DAY_END ? until : WORK_DAY_END;
  return (
    <div
      style={rangeOf({ start: WORK_DAY_START, end })}
      className="timeline-block absolute right-0 left-ruler rounded-block bg-elapsed"
    />
  );
}

export function isWorkingTime(time: string): boolean {
  return time >= WORK_DAY_START && time <= WORK_DAY_END;
}

export function scrollToCurrentTime(): void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document
    .getElementById(CURRENT_TIME_ID)
    ?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
}

function CurrentTimeLine({ time }: { time: string }) {
  return (
    <div
      id={CURRENT_TIME_ID}
      data-testid="current-time"
      aria-hidden="true"
      style={positionOf(time)}
      className="timeline-at pointer-events-none absolute inset-x-0 z-1 flex h-0 items-center"
    >
      <span className="absolute rounded-full bg-ink -ml-1.5 px-1.5 text-xs leading-5 font-semibold text-page">
        {time}
      </span>
      <span className="ml-10 h-0.5 flex-1 bg-ink" />
    </div>
  );
}
