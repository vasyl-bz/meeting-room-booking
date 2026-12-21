import { useState, type ReactNode } from 'react';
import type { Booking } from '../../domain/booking';
import { hasEnded, isEditable, isOwn } from '../../domain/rules';
import { CheckIcon, ClockIcon, PencilIcon, TrashIcon } from '../shared/icons';
import { getBookingColor, getOwnerLabel, getProgressLabel, OwnerIcon } from './booking-look';
import { BookingTitle } from './BookingTitle';
import { formatTimeRange, getTitle } from './format';
import { getDuration, rangeOf } from './timeline-scale';

/** Shorter blocks get less padding, so that the title fits. */
const ROOMY_MINUTES = 45;

interface BookingBlockProps {
  booking: Booking;
  now: Date;
  onEdit: (booking: Booking) => void;
  onDelete: (booking: Booking) => void;
}

/** Lets the page move focus to a booking that has just been saved. */
export const editButtonId = (bookingId: string) => `edit-${bookingId}`;

export function BookingBlock({ booking, now, onEdit, onDelete }: BookingBlockProps) {
  const [expanded, setExpanded] = useState(false);
  const progress = getProgressLabel(booking, now);
  const editable = isEditable(booking, now);
  const title = getTitle(booking);

  const color = getBookingColor(booking, now);
  const padding = getDuration(booking) < ROOMY_MINUTES ? 'py-1' : 'py-2';
  const room = editable ? 'pr-25 sm:pr-60' : 'pr-3';
  const size = expanded ? 'z-1 h-auto min-h-control ring-2 ring-edge' : '';

  return (
    <li
      style={rangeOf(booking)}
      className={`timeline-block absolute inset-x-0 flex flex-col overflow-hidden rounded-block pl-3 ${color} ${padding} ${room} ${size}`}
    >
      <p className="flex gap-x-2.5 text-xs leading-4 whitespace-nowrap">
        <span className="font-semibold">{formatTimeRange(booking)}</span>
        <span className="flex items-center gap-1">
          <OwnerIcon own={isOwn(booking)} />
          {/* On the narrowest phones, the buttons or the progress need its place. The icon stays. */}
          <span className={editable || progress ? 'max-[22.5rem]:sr-only' : ''}>{getOwnerLabel(booking)}</span>
        </span>
        {progress && (
          <span className="flex items-center gap-1">
            {hasEnded(booking, now) ? <CheckIcon /> : <ClockIcon />}
            {progress}
          </span>
        )}
      </p>
      <BookingTitle
        title={title}
        expanded={expanded}
        onToggle={() => setExpanded(!expanded)}
      />
      {editable && (
        <div className="absolute top-0.75 right-1 flex gap-1">
          <ActionButton
            id={editButtonId(booking.id)}
            label="Изменить"
            booking={booking}
            icon={<PencilIcon />}
            onClick={() => onEdit(booking)}
          />
          <ActionButton
            label="Удалить"
            booking={booking}
            icon={<TrashIcon />}
            onClick={() => onDelete(booking)}
          />
        </div>
      )}
    </li>
  );
}

interface ActionButtonProps {
  id?: string;
  label: string;
  booking: Booking;
  icon: ReactNode;
  onClick: () => void;
}

/** Shows only the icon on narrow screens. Its name always says which booking it is for. */
function ActionButton({ id, label, booking, icon, onClick }: ActionButtonProps) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      className="flex h-control min-w-control cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors -outline-offset-2 hover:bg-current/12"
    >
      {icon}
      <span className="sr-only sm:not-sr-only">{label}</span>
      <span className="sr-only">
        : {formatTimeRange(booking)}, {getTitle(booking)}
      </span>
    </button>
  );
}
