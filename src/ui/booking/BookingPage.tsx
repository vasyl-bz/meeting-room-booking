import { useCallback, useRef, useState } from 'react';
import type { Booking } from '../../domain/booking';
import { getFreeSlots, type FreeSlot } from '../../domain/free-slots';
import { toDateString } from '../../domain/time';
import { Button } from '../shared/Button';
import { editButtonId } from './BookingBlock';
import { BookingFormDialog, type FormTarget } from './BookingFormDialog';
import { DateNavigation } from './DateNavigation';
import { DayTimeline, TimelineSkeleton } from './DayTimeline';
import { getErrorMessage } from './error-messages';
import { formatFullDate, formatShortDate, formatTimeRange } from './format';
import { useBookings } from './queries';
import { SavedMessage } from './SavedMessage';
import { useNow } from './use-now';
import { useSelectedDate } from './use-selected-date';

export function BookingPage() {
  const now = useNow();
  const today = toDateString(now);
  const [date, selectDate] = useSelectedDate(today);
  const [formTarget, setFormTarget] = useState<FormTarget>();
  const [message, setMessage] = useState<string>();
  const hideMessage = useCallback(() => setMessage(undefined), []);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<Element>(null);
  const savedRef = useRef<{ booking: Booking; message: string }>(undefined);

  function openForm(target: FormTarget) {
    openerRef.current = document.activeElement;
    savedRef.current = undefined;
    setMessage(undefined);
    setFormTarget(target);
  }

  function handleSaved(booking: Booking) {
    const action = formTarget?.mode === 'edit' ? 'изменено' : 'создано';
    const when = `${formatShortDate(booking.date)}, ${formatTimeRange(booking)}`;
    savedRef.current = { booking, message: `Бронирование ${action}: ${when}` };
    setFormTarget(undefined);
    selectDate(booking.date);
  }

  function handleFormClosed() {
    const saved = savedRef.current;
    // Screen readers ignore the page while the dialog is open, so the message waits.
    setMessage(saved?.message);

    // A free slot disappears once it is booked, so its new booking takes the focus.
    // The heading is the last resort, for example while another day is loading.
    const opener = openerRef.current;
    if (opener instanceof HTMLElement && opener.isConnected) {
      opener.focus();
    } else {
      const editButton = saved && document.getElementById(editButtonId(saved.booking.id));
      (editButton ?? headingRef.current)?.focus();
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header>
        <h1 className="font-medium text-muted">Бронирование переговорной</h1>
      </header>
      <main>
        <h2
          ref={headingRef}
          tabIndex={-1}
          aria-live="polite"
          className="mt-1 mb-5 text-2xl leading-tight font-semibold sm:text-3xl"
        >
          {formatFullDate(date)}
        </h2>
        <DayView date={date} now={now} onSelectDate={selectDate} onOpenForm={openForm} />
      </main>
      <SavedMessage message={message} onExpire={hideMessage} />
      {formTarget && (
        <BookingFormDialog
          target={formTarget}
          now={now}
          onSaved={handleSaved}
          onClose={() => setFormTarget(undefined)}
          onClosed={handleFormClosed}
        />
      )}
    </div>
  );
}

interface DayViewProps {
  date: string;
  now: Date;
  onSelectDate: (date: string) => void;
  onOpenForm: (target: FormTarget) => void;
}

function DayView({ date, now, onSelectDate, onOpenForm }: DayViewProps) {
  const { data: bookings, error, isFetching, refetch } = useBookings(date);
  const today = toDateString(now);
  const slots = bookings ? getFreeSlots(date, bookings, now) : [];
  const summary = bookings && getDaySummary(date, bookings, slots, today);

  const openCreateForm = (start: string) => onOpenForm({ mode: 'create', date, start });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNavigation date={date} today={today} onSelect={onSelectDate} />
        <Button
          variant="primary"
          className="w-full px-4 sm:w-auto"
          disabled={!bookings || date < today}
          onClick={() => openCreateForm(slots.find(({ bookable }) => bookable)?.start ?? '')}
        >
          Забронировать
        </Button>
      </div>

      {error && (
        <div role="alert" className="mt-6 rounded-md bg-surface p-4">
          <p className="font-semibold">
            {bookings
              ? 'Расписание не обновилось, показаны прежние данные'
              : 'Не удалось загрузить расписание'}
          </p>
          <p className="mt-1">{getErrorMessage(error)}</p>
          <Button className="mt-3 px-4" disabled={isFetching} onClick={() => void refetch()}>
            {isFetching ? 'Загружаем…' : 'Повторить'}
          </Button>
        </div>
      )}

      {!bookings && !error && (
        <>
          <p role="status" className="mt-5 text-muted">
            Загружаем расписание…
          </p>
          <TimelineSkeleton />
        </>
      )}

      {summary && (
        <p role="status" className="mt-5">
          {summary}
        </p>
      )}
      {bookings && (
        <DayTimeline
          date={date}
          bookings={bookings}
          slots={slots}
          now={now}
          onSelectSlot={(slot) => openCreateForm(slot.start)}
          onEdit={(booking) => onOpenForm({ mode: 'edit', booking })}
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
