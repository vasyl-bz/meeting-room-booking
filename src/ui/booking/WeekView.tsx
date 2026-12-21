import { toDateString } from '../../domain/time';
import { OTHER_COLOR, OWN_COLOR, OwnerIcon } from './booking-look';
import { startOfWeek } from './calendar-grid';
import { DateNavigation } from './DateNavigation';
import { LoadError } from './LoadError';
import type { OpenDialog } from './open-dialog';
import { useWeekBookings } from './queries';
import { useRetry } from './use-retry';
import { WeekTimeline } from './WeekTimeline';

interface WeekViewProps {
  date: string;
  now: Date;
  onSelectDate: (date: string) => void;
  onOpenDay: (date: string) => void;
  /** Called when the focused element disappears. */
  onFocusLost: () => void;
  onOpenDialog: (dialog: OpenDialog) => void;
}

export function WeekView({
  date,
  now,
  onSelectDate,
  onOpenDay,
  onFocusLost,
  onOpenDialog,
}: WeekViewProps) {
  const query = useWeekBookings(date);
  const { data: bookings, isFetching } = query;
  const { error, retry } = useRetry(startOfWeek(date), query);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <DateNavigation
          view="week"
          date={date}
          today={toDateString(now)}
          onSelect={onSelectDate}
        />
        {/* The status shares a line with the legend, so nothing moves when it changes. */}
        <div className="flex flex-1 flex-row-reverse items-center justify-between gap-x-6 text-sm compact:text-xs max-sm:basis-full max-sm:flex-row max-sm:flex-wrap max-sm:gap-x-2">
          <Legend />
          <p role="status" className="text-muted">
            {!bookings && !error && 'Загружаем расписание…'}
            {bookings?.length === 0 && 'Бронирований нет'}
          </p>
        </div>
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
      {(bookings || !error) && (
        <WeekTimeline
          date={date}
          bookings={bookings}
          now={now}
          onOpenDay={onOpenDay}
          onSelectSlot={(day, { start }) => onOpenDialog({ mode: 'create', date: day, start })}
          onEdit={(booking) => onOpenDialog({ mode: 'edit', booking })}
        />
      )}
    </>
  );
}

const LEGEND = [
  { own: true, label: 'Мои', color: OWN_COLOR },
  { own: false, label: 'Чужие', color: OTHER_COLOR },
];

/** Hidden from screen readers: every booking says whose it is. */
function Legend() {
  return (
    <div aria-hidden="true" className="flex gap-x-3 text-muted max-sm:gap-x-2">
      {LEGEND.map(({ own, label, color }) => (
        <span key={label} className="flex items-center gap-1.5 max-sm:gap-1">
          <span className={`grid h-4 w-6 place-items-center max-sm:w-4.5 rounded-sm ${color}`}>
            <OwnerIcon own={own} />
          </span>
          {label}
        </span>
      ))}
    </div>
  );
}
