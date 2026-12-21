import { useCallback, useRef, useState, type MouseEvent } from 'react';
import type { Booking } from '../../domain/booking';
import { getFreeSlots, type FreeSlot } from '../../domain/free-slots';
import { addDays, toDateString, toTimeString } from '../../domain/time';
import { Button } from '../shared/Button';
import { ErrorMessage } from '../shared/ErrorMessage';
import { ClockIcon } from '../shared/icons';
import { ThemeButton } from '../theme/ThemeButton';
import { editButtonId } from './BookingBlock';
import { BookingFormDialog, type FormTarget } from './BookingFormDialog';
import { DateNavigation } from './DateNavigation';
import { DeleteDialog } from './DeleteDialog';
import { DayTimeline, isWorkingTime, scrollToCurrentTime, TimelineSkeleton } from './DayTimeline';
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

  function showTomorrow() {
    selectDate(addDays(today, 1));
    // The pressed button disappears together with today.
    headingRef.current?.focus();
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
    <div>
      <header className="sticky top-0 z-10 bg-page">
        <div className="mx-auto flex h-header max-w-page items-center justify-between gap-3 px-4">
          {/* The message takes the place of the name, so it never covers a control. */}
          <div className="grid items-center *:col-start-1 *:row-start-1">
            <h1 className={`font-medium text-muted ${message ? 'opacity-0' : ''}`}>
              Бронирование переговорной
            </h1>
            <ResultMessage message={message} onExpire={hideMessage} />
          </div>
          <ThemeButton />
        </div>
      </header>
      <main
        onClickCapture={rememberPressedButton}
        className="mx-auto max-w-page px-4 pt-2 pb-8 sm:pt-6"
      >
        <h2
          ref={headingRef}
          tabIndex={-1}
          aria-live="polite"
          className="mb-5 text-2xl leading-tight font-semibold tracking-tight text-balance proportional-nums sm:text-3xl"
        >
          {/* A no-break space keeps the day next to its month. */}
          {formatFullDate(date).replace(/(\d) /, '$1\u00a0')}
        </h2>
        <DayView
          date={date}
          now={now}
          onSelectDate={selectDate}
          onShowTomorrow={showTomorrow}
          onOpenDialog={openDialog}
        />
      </main>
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
  onShowTomorrow: () => void;
  onOpenDialog: (dialog: OpenDialog) => void;
}

function DayView({ date, now, onSelectDate, onShowTomorrow, onOpenDialog }: DayViewProps) {
  const { data: bookings, error, isFetching, refetch } = useBookings(date);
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
        <DateNavigation date={date} today={today} onSelect={onSelectDate} />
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
        <ErrorMessage className="mt-5">
          <p className="font-semibold">
            {bookings
              ? 'Расписание не обновилось, показаны прежние данные'
              : 'Не удалось загрузить расписание'}
          </p>
          <p className="mt-1">{getErrorMessage(error)}</p>
          <Button
            variant="primary"
            className="mt-3 mb-1 px-4"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {isFetching ? 'Загружаем…' : 'Повторить'}
          </Button>
        </ErrorMessage>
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
