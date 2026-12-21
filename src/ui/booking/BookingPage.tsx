import { useCallback, useRef, useState, type MouseEvent } from 'react';
import type { Booking } from '../../domain/booking';
import { addDays, toDateString } from '../../domain/time';
import { usePointerFlag } from '../shared/use-pointer-flag';
import { ThemeButton } from '../theme/ThemeButton';
import { editButtonId } from './BookingBlock';
import { BookingFormDialog } from './BookingFormDialog';
import { startOfWeek } from './calendar-grid';
import { DayView } from './DayView';
import { DeleteDialog } from './DeleteDialog';
import { apiErrorMessages } from './error-messages';
import { findSlotButton } from './FreeSlotBlock';
import {
  formatDateRange,
  formatFullDate,
  formatShortDate,
  formatTimeRange,
  keepDatesTogether,
} from './format';
import type { OpenDialog } from './open-dialog';
import { ResultMessage } from './ResultMessage';
import { useNow } from './use-now';
import { useScheduleUrl } from './use-schedule-url';
import { ViewSwitch } from './ViewSwitch';
import { WeekView } from './WeekView';

export function BookingPage() {
  usePointerFlag();
  const now = useNow();
  const today = toDateString(now);
  const { date, view, open } = useScheduleUrl(today);
  const isWeek = view === 'week';
  const monday = startOfWeek(date);
  const [dialog, setDialog] = useState<OpenDialog>();
  const [message, setMessage] = useState<string>();
  const hideMessage = useCallback(() => setMessage(undefined), []);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useCallback(() => headingRef.current?.focus(), []);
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

  function openDay(day: string) {
    open(day, 'day');
    // The pressed button disappears together with its day or week.
    focusHeading();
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
    open(booking.date);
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
      (document.getElementById(editButtonId(booking.id)) ?? findSlotButton(booking.date, booking.start));
    (nearby ?? headingRef.current)?.focus();
  }

  return (
    // The week fills the screen, whatever the height of the parts above it.
    <div className={isWeek ? 'flex min-h-svh flex-col' : ''}>
      <header className="sticky top-0 z-10 bg-page">
        <div
          className={`mx-auto flex min-h-header items-center justify-between gap-3 px-4 ${isWeek ? 'max-w-week compact:min-h-control' : 'max-w-page'}`}
        >
          {/* The message takes the place of the name, so it never covers a control. */}
          <div className="grid min-w-0 items-center *:col-start-1 *:row-start-1">
            <h1 className={`font-medium hyphens-auto text-muted wrap-anywhere ${message ? 'opacity-0' : ''}`}>
              Бронирование переговорной
            </h1>
            <ResultMessage message={message} onExpire={hideMessage} />
          </div>
          <ThemeButton />
        </div>
      </header>
      <main
        onClickCapture={rememberPressedButton}
        className={`mx-auto px-4 pt-2 ${isWeek ? 'flex w-full max-w-week flex-1 flex-col pb-6 compact:pt-0 compact:pb-2' : 'max-w-page pb-8 sm:pt-6'}`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-x-4 ${isWeek ? 'mb-4 gap-y-3 compact:mb-1.5 compact:gap-y-1.5' : 'mb-5 gap-y-4'}`}
        >
          <h2
            ref={headingRef}
            tabIndex={-1}
            aria-live="polite"
            className={`text-2xl leading-tight font-semibold tracking-tight text-balance proportional-nums in-data-pointer:outline-none sm:text-3xl ${isWeek ? 'compact:text-lg' : ''}`}
          >
            {keepDatesTogether(isWeek ? formatDateRange(monday, addDays(monday, 6)) : formatFullDate(date))}
          </h2>
          <ViewSwitch view={view} onChange={(next) => open(date, next)} />
        </div>
        {isWeek ? (
          <WeekView
            date={date}
            now={now}
            onSelectDate={open}
            onOpenDay={openDay}
            onFocusLost={focusHeading}
            onOpenDialog={openDialog}
          />
        ) : (
          <DayView
            date={date}
            now={now}
            onSelectDate={open}
            onShowTomorrow={() => openDay(addDays(today, 1))}
            onFocusLost={focusHeading}
            onOpenDialog={openDialog}
          />
        )}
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
