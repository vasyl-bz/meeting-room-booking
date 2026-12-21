import type { ReactNode } from 'react';
import { WORK_DAY_END, WORK_DAY_START, type Booking } from '../../domain/booking';
import type { FreeSlot } from '../../domain/free-slots';
import { fromMinutes, toDateString, toMinutes, toTimeString } from '../../domain/time';
import { BookingBlock } from './BookingBlock';
import { FreeSlotBlock } from './FreeSlotBlock';
import { offsetOf, TIMELINE_HEIGHT } from './timeline-scale';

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

  return (
    <TimelineFrame>
      <ol aria-label="Расписание" className="absolute inset-y-0 right-0 left-14">
        {items.map(({ element }) => element)}
      </ol>
      {date === toDateString(now) && <CurrentTimeLine time={toTimeString(now)} />}
    </TimelineFrame>
  );
}

export function TimelineSkeleton() {
  return (
    <TimelineFrame>
      <div aria-hidden="true" className="absolute inset-y-0 right-0 left-14 motion-safe:animate-pulse">
        <div className="absolute inset-x-0 top-0 h-30 rounded-sm bg-surface" />
        <div className="absolute inset-x-0 top-45 h-45 rounded-sm bg-surface" />
        <div className="absolute inset-x-0 top-120 h-30 rounded-sm bg-surface" />
      </div>
    </TimelineFrame>
  );
}

const HOURS = Array.from(
  { length: (toMinutes(WORK_DAY_END) - toMinutes(WORK_DAY_START)) / 60 + 1 },
  (_, index) => fromMinutes(toMinutes(WORK_DAY_START) + index * 60),
);

/** Ruler with hour labels. Hidden from screen readers: every block states its time. */
function TimelineFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative mt-7 mb-3" style={{ height: TIMELINE_HEIGHT }}>
      <div aria-hidden="true">
        {HOURS.map((hour) => (
          <div
            key={hour}
            style={{ top: offsetOf(hour) }}
            className="absolute inset-x-0 flex items-center"
          >
            <span className="absolute w-10 text-xs text-muted">{hour}</span>
            <span className="ml-11 h-px flex-1 bg-line" />
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}

function CurrentTimeLine({ time }: { time: string }) {
  if (time < WORK_DAY_START || time > WORK_DAY_END) {
    return null;
  }
  return (
    <div
      data-testid="current-time"
      aria-hidden="true"
      style={{ top: offsetOf(time) }}
      className="pointer-events-none absolute inset-x-0 flex items-center"
    >
      <span className="absolute rounded-sm bg-ink px-1.5 text-xs leading-5 font-semibold text-white">
        {time}
      </span>
      <span className="ml-11 h-0.5 flex-1 bg-ink" />
    </div>
  );
}
