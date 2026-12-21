import type { Booking } from '../../domain/booking';
import { getFreeSlots, type FreeSlot } from '../../domain/free-slots';
import { toDateString, toTimeString } from '../../domain/time';
import { Button } from '../shared/Button';
import { ClockIcon } from '../shared/icons';
import { DateNavigation } from './DateNavigation';
import { DayTimeline, scrollToCurrentTime, TimelineSkeleton } from './DayTimeline';
import { LoadError } from './LoadError';
import type { OpenDialog } from './open-dialog';
import { useBookings } from './queries';
import { isWorkingTime } from './TimeScale';
import { useRetry } from './use-retry';

interface DayViewProps {
  date: string;
  now: Date;
  onSelectDate: (date: string) => void;
  onShowTomorrow: () => void;
  /** Called when the focused element disappears. */
  onFocusLost: () => void;
  onOpenDialog: (dialog: OpenDialog) => void;
}

export function DayView({
  date,
  now,
  onSelectDate,
  onShowTomorrow,
  onFocusLost,
  onOpenDialog,
}: DayViewProps) {
  const query = useBookings(date);
  const { data: bookings, isFetching } = query;
  const { error, retry } = useRetry(date, query);
  const today = toDateString(now);
  const time = toTimeString(now);
  const slots = bookings ? getFreeSlots(date, bookings, now) : [];
  const summary = bookings && getDaySummary(date, bookings, slots, today);

  const hasFreeTime = slots.some(({ bookable }) => bookable);
  const showCurrentTime = date === today && isWorkingTime(time);

  const openCreateForm = (start: string) => onOpenDialog({ mode: 'create', date, start });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNavigation view="day" date={date} today={today} onSelect={onSelectDate} />
        <Button
          variant="primary"
          className="w-full px-6 sm:w-auto"
          disabled={!bookings || date < today}
          onClick={() => openCreateForm(slots.find(({ bookable }) => bookable)?.start ?? '')}
        >
          Забронировать
        </Button>
      </div>

      {error && (
        <LoadError
          error={error}
          outdated={bookings !== undefined}
          loading={isFetching}
          onRetry={retry}
          onFocusLost={onFocusLost}
        />
      )}

      {!bookings && !error && (
        <>
          <p role="status" className="mt-5 text-muted">
            Загружаем расписание…
          </p>
          <TimelineSkeleton />
        </>
      )}

      {bookings && (summary || showCurrentTime) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4">
          {summary && (
            <p role="status" className="text-muted">
              {summary}
            </p>
          )}
          <div className="-ml-4 flex">
            {date === today && !hasFreeTime && (
              <Button className="px-4 text-accent" onClick={onShowTomorrow}>
                Показать завтра
              </Button>
            )}
            {showCurrentTime && (
              <Button
                className="flex items-center gap-1.5 px-4 text-accent"
                onClick={scrollToCurrentTime}
              >
                <ClockIcon />
                Сейчас {time}
              </Button>
            )}
          </div>
        </div>
      )}
      {bookings && (
        <DayTimeline
          date={date}
          bookings={bookings}
          slots={slots}
          now={now}
          onSelectSlot={(slot) => openCreateForm(slot.start)}
          onEdit={(booking) => onOpenDialog({ mode: 'edit', booking })}
          onDelete={(booking) => onOpenDialog({ mode: 'delete', booking })}
        />
      )}
    </>
  );
}

function getDaySummary(
  date: string,
  bookings: readonly Booking[],
  slots: readonly FreeSlot[],
  today: string,
): string | undefined {
  if (date < today) {
    return bookings.length > 0
      ? 'Этот день прошёл, доступен только просмотр.'
      : 'Этот день прошёл, бронирований не было.';
  }
  if (!slots.some(({ bookable }) => bookable)) {
    return date === today
      ? 'На сегодня свободного времени не осталось.'
      : 'Весь день занят. Выберите другую дату.';
  }
  return bookings.length === 0 ? 'На этот день бронирований пока нет.' : undefined;
}
