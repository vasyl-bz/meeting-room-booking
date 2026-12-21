import type { CSSProperties } from 'react';
import { WORK_DAY_END, WORK_DAY_START, type Booking } from '../../domain/booking';
import { getFreeSlots, type FreeSlot } from '../../domain/free-slots';
import { isEditable, isOwn } from '../../domain/rules';
import { toDateString, toTimeString } from '../../domain/time';
import { editButtonId } from './BookingBlock';
import { getBookingColor, getOwnerLabel, getProgressLabel, OwnerIcon } from './booking-look';
import { getWeek } from './calendar-grid';
import { isWithinLimits } from './date-limits';
import { FreeSlotBlock } from './FreeSlotBlock';
import { formatDayName, formatFullDate, formatTimeRange, getTitle, WEEKDAYS } from './format';
import { CurrentTimeLabel, ElapsedTime, HourLines, isWorkingTime } from './TimeScale';
import { getDuration, positionOf, rangeOf } from './timeline-scale';
import { useFittingLines } from './use-fitting-lines';

const HOURS_SHOWN = getDuration({ start: WORK_DAY_START, end: WORK_DAY_END }) / 60;

/** The scale stretches to the free height of the screen, so an hour is a share of it. */
const SCALE_STYLE = { '--hour-height': `calc(100% / ${HOURS_SHOWN})` } as CSSProperties;

interface WeekTimelineProps {
  /** Any day of the week. */
  date: string;
  /** Undefined while loading: the grid keeps its size and shows placeholders. */
  bookings: readonly Booking[] | undefined;
  now: Date;
  onOpenDay: (date: string) => void;
  onSelectSlot: (date: string, slot: FreeSlot) => void;
  onEdit: (booking: Booking) => void;
}

export function WeekTimeline({ date, now, ...columnProps }: WeekTimelineProps) {
  const week = getWeek(date);
  const time = toTimeString(now);
  const showCurrentTime = week.includes(toDateString(now)) && isWorkingTime(time);

  return (
    <div
      style={SCALE_STYLE}
      className="relative mt-4 mb-2 flex max-h-240 min-h-136 flex-1 [--header:2.75rem] compact:mt-1.5 compact:min-h-56 compact:[--header:2.25rem] compact:[--spacing-ruler:1.375rem]"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-(--header) bottom-0">
        <HourLines short />
        {showCurrentTime && (
          <div
            style={positionOf(time)}
            className="timeline-at absolute z-1 flex h-0 items-center compact:hidden"
          >
            <CurrentTimeLabel time={time} />
          </div>
        )}
      </div>
      <ol
        aria-label="Расписание недели"
        className="ml-ruler grid min-w-0 flex-1 grid-cols-7 gap-1.5 compact:gap-1"
      >
        {week.map((day, index) => (
          <DayColumn
            key={day}
            date={day}
            weekday={WEEKDAYS[index]?.short ?? ''}
            now={now}
            {...columnProps}
          />
        ))}
      </ol>
    </div>
  );
}

interface DayColumnProps extends WeekTimelineProps {
  weekday: string;
}

function DayColumn({
  date,
  weekday,
  bookings,
  now,
  onOpenDay,
  onSelectSlot,
  onEdit,
}: DayColumnProps) {
  const isToday = date === toDateString(now);
  const time = toTimeString(now);
  // The first and the last week reach a few days beyond the limits.
  const canOpen = isWithinLimits(date);

  return (
    <li className="relative flex min-w-0 flex-col">
      <h3 className="h-(--header) shrink-0">
        {/* On phones the button covers the whole column. */}
        <button
          type="button"
          aria-label={formatFullDate(date)}
          aria-current={isToday ? 'date' : undefined}
          disabled={!canOpen}
          onClick={() => onOpenDay(date)}
          className={`flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-control text-sm font-medium transition-colors -outline-offset-2 hover:bg-tint hover:text-accent compact:h-8 compact:flex-col compact:gap-0 compact:text-xs compact:leading-3.5 compact:after:absolute compact:after:inset-0 compact:after:z-2 compact:after:rounded-md compact:active:after:bg-tint disabled:pointer-events-none ${isToday ? 'font-semibold text-accent inset-ring-2 inset-ring-accent' : ''}`}
        >
          <span className={isToday ? '' : 'text-muted'}>{weekday}</span>
          <span>{Number(date.slice(8))}</span>
        </button>
      </h3>
      <div className="relative flex-1">
        <ElapsedTime date={date} now={now} />
        {bookings ? (
          <ol aria-label={formatFullDate(date)} className="absolute inset-0">
            {getItems(date, bookings, now).map((item) =>
              'id' in item ? (
                <WeekBooking key={item.id} booking={item} now={now} onEdit={onEdit} />
              ) : (
                <FreeSlotBlock
                  key={`free-${item.start}`}
                  inWeek
                  date={date}
                  slot={item}
                  onSelect={(slot) => onSelectSlot(date, slot)}
                />
              ),
            )}
          </ol>
        ) : (
          <div
            aria-hidden="true"
            style={rangeOf({ start: '10:00', end: '12:00' })}
            className="timeline-block absolute inset-x-0 animate-pulse rounded-block bg-past compact:rounded-md"
          />
        )}
        {isToday && isWorkingTime(time) && (
          <div
            data-testid="current-time"
            aria-hidden="true"
            style={positionOf(time)}
            className="timeline-at pointer-events-none absolute inset-x-0 z-1 h-0.5 -translate-y-1/2 bg-ink"
          />
        )}
      </div>
    </li>
  );
}

/** Bookings and free slots of the day in time order, for reading and for Tab. */
function getItems(date: string, bookings: readonly Booking[], now: Date): (Booking | FreeSlot)[] {
  return [
    ...bookings.filter((booking) => booking.date === date),
    ...getFreeSlots(date, bookings, now).filter(({ bookable }) => bookable && isWithinLimits(date)),
  ].sort((a, b) => a.start.localeCompare(b.start));
}

interface WeekBookingProps {
  booking: Booking;
  now: Date;
  onEdit: (booking: Booking) => void;
}

function WeekBooking({ booking, now, onEdit }: WeekBookingProps) {
  const title = getTitle(booking);
  const { boxRef, textRef, lines } = useFittingLines(title);
  const description = [
    formatDayName(booking.date),
    formatTimeRange(booking),
    getOwnerLabel(booking),
    title,
    getProgressLabel(booking, now),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <li
      style={rangeOf(booking)}
      className={`timeline-block absolute inset-x-0 overflow-hidden rounded-block compact:rounded-md ${getBookingColor(booking, now)}`}
    >
      <span className="sr-only">{description}</span>
      {/* The content depends on the size of the block: what does not fit is left out. */}
      <div aria-hidden="true" title={title} className="@container-[size] size-full">
        <div className="flex size-full flex-col px-2 py-1 text-xs leading-4 compact:items-center compact:justify-center compact:p-0 [@container(height<2.5rem)]:flex-row [@container(height<2.5rem)]:items-center [@container(height<2.5rem)]:gap-1.5">
          <p className="flex shrink-0 items-center gap-1 font-semibold">
            <span className="[@container(height<0.875rem)]:hidden">
              <OwnerIcon own={isOwn(booking)} />
            </span>
            <span className="compact:hidden">
              {booking.start}
              <span className="hidden [@container(width>=7rem)_and_(height>=2.5rem)]:inline">–{booking.end}</span>
            </span>
          </p>
          <div ref={boxRef} className="min-h-0 min-w-0 flex-1 compact:hidden">
            <span
              ref={textRef}
              style={{ WebkitLineClamp: lines }}
              className="line-clamp-1 hyphens-auto wrap-anywhere"
            >
              {title}
            </span>
          </div>
        </div>
      </div>
      {isEditable(booking, now) && (
        <button
          type="button"
          id={editButtonId(booking.id)}
          onClick={() => onEdit(booking)}
          className="absolute inset-0 cursor-pointer rounded-block transition-colors -outline-offset-2 hover:bg-current/8 compact:hidden"
        >
          <span className="sr-only">
            Изменить: {formatDayName(booking.date)}, {formatTimeRange(booking)}, {title}
          </span>
        </button>
      )}
    </li>
  );
}
