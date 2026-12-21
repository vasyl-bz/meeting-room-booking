import type { ReactNode } from 'react';
import { WORK_DAY_END, WORK_DAY_START, type Booking } from '../../domain/booking';
import type { FreeSlot } from '../../domain/free-slots';
import { toDateString, toTimeString } from '../../domain/time';
import { BookingBlock } from './BookingBlock';
import { FreeSlotBlock } from './FreeSlotBlock';
import { CurrentTimeLabel, ElapsedTime, HourLines, isWorkingTime } from './TimeScale';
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
      element: (
        <FreeSlotBlock
          key={`free-${slot.start}`}
          date={date}
          slot={slot}
          onSelect={onSelectSlot}
        />
      ),
    })),
  ].sort((a, b) => a.start.localeCompare(b.start));

  const time = toTimeString(now);

  return (
    <TimelineFrame>
      <div className="absolute inset-y-0 right-0 left-ruler">
        <ElapsedTime date={date} now={now} />
      </div>
      <HourLines />
      <ol aria-label="Расписание" className="absolute inset-y-0 right-0 left-ruler">
        {items.map(({ element }) => element)}
      </ol>
      {date === toDateString(now) && isWorkingTime(time) && <CurrentTimeLine time={time} />}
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
      <HourLines />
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

function TimelineFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 pb-4">
      <div className="timeline-block relative" style={rangeOf(WORK_DAY)}>
        {children}
      </div>
    </div>
  );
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
      <CurrentTimeLabel time={time} />
      <span className="ml-10 h-0.5 flex-1 bg-ink" />
    </div>
  );
}
