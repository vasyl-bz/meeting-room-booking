import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useRef } from 'react';
import { ApiError } from '../../api/errors';
import type { Booking } from '../../domain/booking';
import { Button } from '../shared/Button';
import { dialogClass, overlayClass } from '../shared/dialog';
import { ErrorMessage } from '../shared/ErrorMessage';
import { getErrorMessage } from './error-messages';
import { formatFullDate, formatTimeRange, getTitle } from './format';
import { useDeleteBooking } from './queries';

interface DeleteDialogProps {
  booking: Booking;
  onDeleted: () => void;
  /** The booking was gone before the request arrived. */
  onAlreadyDeleted: () => void;
  onClose: () => void;
  /** Called after the dialog is gone, when the page can receive focus again. */
  onClosed: () => void;
}

export function DeleteDialog({
  booking,
  onDeleted,
  onAlreadyDeleted,
  onClose,
  onClosed,
}: DeleteDialogProps) {
  const remove = useDeleteBooking();
  const cancelRef = useRef<HTMLButtonElement>(null);
  // State updates too late to stop a second click in the same moment.
  const deleting = useRef(false);

  const { error, isPending } = remove;
  const canDelete = !error || isTemporary(error);

  async function handleDelete() {
    if (deleting.current) {
      return;
    }
    deleting.current = true;
    try {
      await remove.mutateAsync(booking);
      onDeleted();
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'NOT_FOUND') {
        onAlreadyDeleted();
      } else if (!isTemporary(failure)) {
        // The delete button is about to disappear, so it cannot keep the focus.
        cancelRef.current?.focus();
      }
    } finally {
      deleting.current = false;
    }
  }

  function close() {
    // The result of a request in progress must not be missed.
    if (!isPending) {
      onClose();
    }
  }

  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && close()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClass} />
        <AlertDialog.Content
          className={dialogClass}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed();
          }}
        >
          <AlertDialog.Title className="mb-3 text-xl font-semibold">
            Удалить бронирование?
          </AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div>
              <p className="font-medium wrap-anywhere">{getTitle(booking)}</p>
              <p>{formatFullDate(booking.date)}</p>
              <p>{formatTimeRange(booking)}</p>
            </div>
          </AlertDialog.Description>

          {error && <ErrorMessage className="mt-4">{getErrorMessage(error)}</ErrorMessage>}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            {/* The alert dialog gives this button the initial focus. */}
            <AlertDialog.Cancel asChild>
              <Button ref={cancelRef} className="px-4">
                {canDelete ? 'Отмена' : 'Закрыть'}
              </Button>
            </AlertDialog.Cancel>
            {canDelete && (
              // Not disabled while deleting: a disabled button would lose focus.
              <Button
                variant="danger"
                className="min-w-32 px-4"
                aria-disabled={isPending}
                onClick={() => void handleDelete()}
              >
                {isPending ? 'Удаляем…' : error ? 'Повторить' : 'Удалить'}
              </Button>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/** Another attempt can help only if the server or the connection failed. */
function isTemporary(error: unknown): boolean {
  return !(error instanceof ApiError) || error.code === 'SERVER_ERROR' || error.code === 'NETWORK';
}
