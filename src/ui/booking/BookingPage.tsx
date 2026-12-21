import { useCallback, useRef, useState, type MouseEvent } from 'react';
import type { Booking } from '../../domain/booking';
import { getFreeSlots, type FreeSlot } from '../../domain/free-slots';
import { toDateString } from '../../domain/time';
import { Button } from '../shared/Button';
import { editButtonId } from './BookingBlock';
import { BookingFormDialog, type FormTarget } from './BookingFormDialog';
import { DateNavigation } from './DateNavigation';
import { DeleteDialog } from './DeleteDialog';
import { DayTimeline, TimelineSkeleton } from './DayTimeline';
import { apiErrorMessages, getErrorMessage } from './error-messages';
import { findSlotButton } from './FreeSlotBlock';
import { formatFullDate, formatShortDate, formatTimeRange } from './format';
import { useBookings } from './queries';
import { ResultMessage } from './ResultMessage';
import { useNow } from './use-now';
import { useSelectedDate } from './use-selected-date';

type OpenDialog = FormTarget | { mode: 'delete'; booking: Booking };

export function BookingPage() {
  const now = useNow();
  const today = toDateString(now);
  const [date, selectDate] = useSelectedDate(today);
  const [dialog, setDialog] = useState<OpenDialog>();
  const [message, setMessage] = useState<string>();
  const hideMessage = useCallback(() => setMessage(undefined), []);

  const headingRef = useRef<HTMLHeadingElement>(null);
  /** The last pressed button. Safari does not focus buttons on click, so activeElement is not enough. */
  const openerRef = useRef<HTMLButtonElement>(null);
  /** What the dialog was about and how it ended. Used once the dialog is gone. */
  const resultRef = useRef<{ booking?: Booking; message?: string }>({});

  function openDialog(next: OpenDialog) {
    resultRef.current = next.mode === 'create' ? {} : { booking: next.booking };
    setMessage(undefined);
    setDialog(next);
  }

  function rememberPressedButton(event: MouseEvent) {
    openerRef.current = event.target instanceof Element ? event.target.closest('button') : null;
  }

  function closeDialog() {
    setDialog(undefined);
  }

  function finish(booking: Booking, message: string) {
    resultRef.current = { booking, message };
    closeDialog();
  }

  function handleSaved(booking: Booking) {
    const action = dialog?.mode === 'edit' ? 'изменено' : 'создано';
    finish(booking, `Бронирование ${action}: ${formatWhen(booking)}`);
    selectDate(booking.date);
  }

  function handleDialogClosed() {
    const { booking, message: result } = resultRef.current;
    // Screen readers ignore the page while the dialog is open, so the message waits.
    setMessage(result);

    if (openerRef.current?.isConnected) {
      openerRef.current.focus();
      return;
    }
    // The pressed button is gone: its slot is booked now, or its booking is deleted.
    // Move to the booking itself, then to the free time in its place. The heading is
    // the last resort, for example while another day is loading.
    const nearby =
      booking &&
      (document.getElementById(editButtonId(booking.id)) ?? findSlotButton(booking.start));
    (nearby ?? headingRef.current)?.focus();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header>
        <h1 className="font-medium text-muted">Бронирование переговорной</h1>
      </header>
      <main onClickCapture={rememberPressedButton}>
        <h2
          ref={headingRef}
          tabIndex={-1}
          aria-live="polite"
          className="mt-1 mb-5 text-2xl leading-tight font-semibold sm:text-3xl"
        >
          {formatFullDate(date)}
        </h2>
        <DayView date={date} now={now} onSelectDate={selectDate} onOpenDialog={openDialog} />
      </main>
      <ResultMessage message={message} onExpire={hideMessage} />
      {dialog?.mode === 'delete' && (
        <DeleteDialog
          booking={dialog.booking}
          onDeleted={() =>
            finish(dialog.booking, `Бронирование удалено: ${formatWhen(dialog.booking)}`)
          }
          onAlreadyDeleted={() => finish(dialog.booking, apiErrorMessages.NOT_FOUND)}
          onClose={closeDialog}
          onClosed={handleDialogClosed}
        />
      )}
      {dialog && dialog.mode !== 'delete' && (
        <BookingFormDialog
          target={dialog}
          now={now}
          onSaved={handleSaved}
          onClose={closeDialog}
          onClosed={handleDialogClosed}
        />
      )}
    </div>
  );
}

function formatWhen(booking: Booking): string {
  return `${formatShortDate(booking.date)}, ${formatTimeRange(booking)}`;
}

interface DayViewProps {
  date: string;
  now: Date;
  onSelectDate: (date: string) => void;
  onOpenDialog: (dialog: OpenDialog) => void;
}

function DayView({ date, now, onSelectDate, onOpenDialog }: DayViewProps) {
  const { data: bookings, error, isFetching, refetch } = useBookings(date);
  const today = toDateString(now);
  const slots = bookings ? getFreeSlots(date, bookings, now) : [];
  const summary = bookings && getDaySummary(date, bookings, slots, today);

  const openCreateForm = (start: string) => onOpenDialog({ mode: 'create', date, start });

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
