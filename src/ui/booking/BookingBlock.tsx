import { useState } from 'react';
import type { Booking } from '../../domain/booking';
import { hasEnded, isEditable, isOwn, isPast } from '../../domain/rules';
import { CheckIcon, ClockIcon, LockIcon, PencilIcon, PersonIcon } from '../shared/icons';
import { BookingTitle } from './BookingTitle';
import { formatTimeRange } from './format';
import { blockStyle } from './timeline-scale';

const BORDERS_PX = 2;
const HEADER_LINE_PX = 16;
const TITLE_LINE_PX = 18;
/** Two title lines fit into a 30-minute block only with the small padding. */
const SMALL_PADDING_PX = 2;
const NORMAL_PADDING_PX = 6;

interface BookingBlockProps {
  booking: Booking;
  now: Date;
  onEdit: (booking: Booking) => void;
}

/** Lets the page move focus to a booking that has just been saved. */
export const editButtonId = (bookingId: string) => `edit-${bookingId}`;

export function BookingBlock({ booking, now, onEdit }: BookingBlockProps) {
  const [expanded, setExpanded] = useState(false);
  const own = isOwn(booking);
  const past = isPast(booking, now);
  const editable = isEditable(booking, now);
  const title = booking.title ?? 'Без названия';
  const style = blockStyle(booking);
  const padding = style.height < 80 ? SMALL_PADDING_PX : NORMAL_PADDING_PX;
  const titleSpace = style.height - BORDERS_PX - HEADER_LINE_PX - 2 * padding;
  const titleLines = Math.max(1, Math.floor(titleSpace / TITLE_LINE_PX));

  const look = past
    ? 'border-line border-l-muted/60 bg-white text-muted'
    : own
      ? 'border-accent/30 border-l-accent bg-accent-soft'
      : 'border-line border-l-muted bg-surface';

  return (
    <li
      style={{
        top: style.top,
        paddingBlock: padding,
        ...(expanded ? { minHeight: style.height } : { height: style.height }),
      }}
      className={`absolute inset-x-0 overflow-hidden rounded-sm border border-l-4 pl-2 ${editable ? 'pr-13 sm:pr-32' : 'pr-2'} ${look} ${own ? '' : 'hatched'} ${expanded ? 'z-10 shadow-lg' : ''}`}
    >
      <p className="flex gap-x-2.5 text-xs leading-4 whitespace-nowrap">
        <span className="font-semibold">{formatTimeRange(booking)}</span>
        <span className="flex items-center gap-1">
          {own ? <PersonIcon /> : <LockIcon />}
          {own ? 'Моя бронь' : 'Чужая бронь'}
        </span>
        {past && (
          <span className="flex items-center gap-1">
            {hasEnded(booking, now) ? <CheckIcon /> : <ClockIcon />}
            {hasEnded(booking, now) ? 'Прошла' : 'Идёт'}
          </span>
        )}
      </p>
      <BookingTitle
        title={title}
        maxLines={titleLines}
        expanded={expanded}
        onToggle={() => setExpanded(!expanded)}
      />
      {editable && (
        <button
          type="button"
          id={editButtonId(booking.id)}
          onClick={() => onEdit(booking)}
          className="absolute top-1 right-1 flex h-12 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2 text-sm font-medium text-accent -outline-offset-2 hover:bg-white"
        >
          <PencilIcon />
          <span className="sr-only sm:not-sr-only">Изменить</span>
          <span className="sr-only">
            : {formatTimeRange(booking)}, {title}
          </span>
        </button>
      )}
    </li>
  );
}
