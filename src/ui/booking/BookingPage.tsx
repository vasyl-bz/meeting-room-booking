import type { Booking } from '../../domain/booking';
import { getFreeSlots, type FreeSlot } from '../../domain/free-slots';
import { parseDate, toDateString } from '../../domain/time';
import { Button } from '../shared/Button';
import { DateNavigation } from './DateNavigation';
import { DayTimeline, TimelineSkeleton } from './DayTimeline';
import { getErrorMessage } from './error-messages';
import { useBookings } from './queries';
import { useNow } from './use-now';
import { useSelectedDate } from './use-selected-date';

export function BookingPage() {
  const now = useNow();
  const today = toDateString(now);
  const [date, selectDate] = useSelectedDate(today);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header>
        <h1 className="font-medium text-muted">Бронирование переговорной</h1>
      </header>
      <main>
        <h2
          aria-live="polite"
          className="mt-1 mb-5 text-2xl leading-tight font-semibold sm:text-3xl"
        >
          {formatFullDate(date)}
        </h2>
        <DateNavigation date={date} today={today} onSelect={selectDate} />
        <DaySchedule date={date} now={now} />
      </main>
    </div>
  );
}

function DaySchedule({ date, now }: { date: string; now: Date }) {
  const { data: bookings, error, isFetching, refetch } = useBookings(date);

  const retryButton = (
    <Button className="mt-3 px-4" disabled={isFetching} onClick={() => void refetch()}>
      {isFetching ? 'Загружаем…' : 'Повторить'}
    </Button>
  );

  if (!bookings) {
    return error ? (
      <div role="alert" className="mt-6 rounded-md bg-surface p-4">
        <p className="font-semibold">Не удалось загрузить расписание</p>
        <p className="mt-1">{getErrorMessage(error)}</p>
        {retryButton}
      </div>
    ) : (
      <>
        <p role="status" className="mt-5 text-muted">
          Загружаем расписание…
        </p>
        <TimelineSkeleton />
      </>
    );
  }

  const slots = getFreeSlots(date, bookings, now);
  const summary = getDaySummary(date, bookings, slots, toDateString(now));

  return (
    <>
      {error && (
        <div role="alert" className="mt-6 rounded-md bg-surface p-4">
          <p className="font-semibold">Расписание не обновилось, показаны прежние данные</p>
          <p className="mt-1">{getErrorMessage(error)}</p>
          {retryButton}
        </div>
      )}
      {summary && (
        <p role="status" className="mt-5">
          {summary}
        </p>
      )}
      <DayTimeline date={date} bookings={bookings} slots={slots} now={now} />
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

const fullDateFormat = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function formatFullDate(date: string): string {
  const text = fullDateFormat.format(parseDate(date));
  return text.charAt(0).toUpperCase() + text.slice(1);
}
