import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import { useId, useRef } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { ApiError } from '../../api/errors';
import type { Booking } from '../../domain/booking';
import type { ValidationContext } from '../../domain/rules';
import { fitEnd, getEndOptions, getStartOptions } from '../../domain/time-options';
import { isValidDate, isValidTime, toDateString, toMinutes } from '../../domain/time';
import { Button } from '../shared/Button';
import { dialogClass, overlayClass } from '../shared/dialog';
import { ErrorMessage } from '../shared/ErrorMessage';
import { controlClass, errorProps, Field } from '../shared/Field';
import { createBookingFormSchema, toBookingInput, type BookingFormValues } from './booking-form-schema';
import { BusyTimes } from './BusyTimes';
import { DatePicker } from './DatePicker';
import {
  conflictNotRefreshedMessage,
  getErrorMessage,
  violationMessages,
} from './error-messages';
import { useBookings, useLoadedDays, useSaveBooking } from './queries';
import { TimeSelect } from './TimeSelect';

const DEFAULT_DURATION_MINUTES = 60;

/** What the form was opened for. An empty start means that the day has no free time. */
export type FormTarget =
  | { mode: 'create'; date: string; start: string }
  | { mode: 'edit'; booking: Booking };

interface BookingFormDialogProps {
  target: FormTarget;
  now: Date;
  onSaved: (booking: Booking) => void;
  onClose: () => void;
  /** Called after the dialog is gone, when the page can receive focus again. */
  onClosed: () => void;
}

export function BookingFormDialog({ target, now, onSaved, onClose, onClosed }: BookingFormDialogProps) {
  const id = useId();
  const editing = target.mode === 'edit' ? target.booking : undefined;
  const editingContext = editing ? { editingId: editing.id } : {};
  const loadedDays = useLoadedDays();
  const save = useSaveBooking();
  // State updates too late to stop a second click in the same moment.
  const submitting = useRef(false);

  /** Reads the clock and the bookings at the time of the check, not of the last render. */
  const resolver: Resolver<BookingFormValues> = (values, context, options) => {
    const schema = createBookingFormSchema({
      now: new Date(),
      bookings: loadedDays.getBookings(values.date),
      ...editingContext,
    });
    return zodResolver(schema)(values, context, options);
  };

  const form = useForm<BookingFormValues>({
    resolver,
    defaultValues: getInitialValues(target, loadedDays.getBookings),
  });
  const { errors, isSubmitted } = form.formState;
  const formError = errors.root?.server;
  const [date, start, end] = useWatch({ control: form.control, name: ['date', 'start', 'end'] });

  const today = toDateString(now);
  const canLoadDay = isValidDate(date) && date >= today;
  const day = useBookings(date, { enabled: canLoadDay });
  const context: ValidationContext = { now, bookings: day.data ?? [], ...editingContext };

  /** Clears the message about the old time and checks the related fields together. */
  function handleTimeChanged() {
    form.clearErrors('root.server');
    if (isSubmitted) {
      void form.trigger(['date', 'start', 'end']);
    }
  }

  function changeStart(value: string) {
    const duration =
      isValidTime(start) && isValidTime(end) && start < end
        ? toMinutes(end) - toMinutes(start)
        : DEFAULT_DURATION_MINUTES;
    form.setValue('start', value);
    form.setValue('end', fitEnd(date, value, duration, context));
    handleTimeChanged();
  }

  function changeEnd(value: string) {
    form.setValue('end', value);
    handleTimeChanged();
  }

  async function submit(values: BookingFormValues) {
    if (submitting.current) {
      return;
    }
    submitting.current = true;
    try {
      const input = toBookingInput(values);
      onSaved(await save.mutateAsync(editing ? { id: editing.id, input } : { input }));
    } catch (error) {
      showError(error, values.date);
    } finally {
      submitting.current = false;
    }
  }

  function showError(error: unknown, requestedDate: string) {
    const isConflict = error instanceof ApiError && error.code === 'CONFLICT';
    const violations = error instanceof ApiError ? error.violations : [];
    for (const { code, field } of violations) {
      form.setError(field, { type: code, message: violationMessages[code] });
    }
    form.setError('root.server', {
      type: 'server',
      message:
        isConflict && !loadedDays.isUpToDate(requestedDate)
          ? conflictNotRefreshedMessage
          : getErrorMessage(error),
    });

    if (isConflict) {
      form.setFocus('start');
    } else if (violations[0]) {
      form.setFocus(violations[0].field);
    }
  }

  function close() {
    // The result of a request in progress must not be missed.
    if (!save.isPending) {
      onClose();
    }
  }

  const submitLabel = editing ? 'Сохранить' : 'Забронировать';

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayClass} />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed();
          }}
          className={dialogClass}
        >
          <Dialog.Title className="mb-4 text-xl font-semibold">
            {editing ? 'Изменить бронирование' : 'Новое бронирование'}
          </Dialog.Title>

          <form
            noValidate
            className="grid grid-cols-2 gap-4"
            onSubmit={(event) => void form.handleSubmit(submit)(event)}
          >
            <Field
              id={`${id}-title`}
              label="Название (необязательно)"
              error={errors.title?.message}
              className="col-span-2"
            >
              <input
                id={`${id}-title`}
                type="text"
                autoComplete="off"
                className={`w-full ${controlClass}`}
                {...errorProps(`${id}-title`, errors.title?.message)}
                {...form.register('title')}
              />
            </Field>

            <Field id={`${id}-date`} label="Дата" error={errors.date?.message} className="col-span-2">
              <Controller
                name="date"
                control={form.control}
                render={({ field }) => (
                  <DatePicker
                    ref={field.ref}
                    id={`${id}-date`}
                    value={field.value}
                    today={today}
                    min={today}
                    onChange={(value) => {
                      field.onChange(value);
                      handleTimeChanged();
                    }}
                    {...errorProps(`${id}-date`, errors.date?.message)}
                  />
                )}
              />
            </Field>

            {canLoadDay && (
              <BusyTimes
                date={date}
                bookings={day.data?.filter((booking) => booking.id !== editing?.id)}
                failed={day.isError}
              />
            )}

            <Field id={`${id}-start`} label="Начало" error={errors.start?.message}>
              <TimeSelect
                id={`${id}-start`}
                {...errorProps(`${id}-start`, errors.start?.message)}
                {...form.register('start')}
                value={start}
                options={getStartOptions(date, context)}
                onChange={(event) => changeStart(event.target.value)}
              />
            </Field>

            <Field id={`${id}-end`} label="Окончание" error={errors.end?.message}>
              <TimeSelect
                id={`${id}-end`}
                {...errorProps(`${id}-end`, errors.end?.message)}
                {...form.register('end')}
                value={end}
                options={isValidTime(start) ? getEndOptions(date, start, context) : []}
                onChange={(event) => changeEnd(event.target.value)}
              />
            </Field>

            {formError?.message && (
              <ErrorMessage className="col-span-2">{formError.message}</ErrorMessage>
            )}

            <div className="col-span-2 mt-1 flex flex-wrap justify-end gap-3">
              <Button className="px-4" onClick={close}>
                Отмена
              </Button>
              {/* Not disabled while saving: a disabled button would lose focus. */}
              <Button
                type="submit"
                variant="primary"
                className="min-w-40 px-4"
                aria-disabled={save.isPending}
              >
                {save.isPending ? 'Сохраняем…' : submitLabel}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function getInitialValues(
  target: FormTarget,
  getBookings: (date: string) => Booking[],
): BookingFormValues {
  if (target.mode === 'edit') {
    const { title = '', date, start, end } = target.booking;
    return { title, date, start, end };
  }
  const { date, start } = target;
  const end = start
    ? fitEnd(date, start, DEFAULT_DURATION_MINUTES, { bookings: getBookings(date) })
    : '';
  return { title: '', date, start, end };
}
