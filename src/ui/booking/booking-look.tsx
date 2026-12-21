import type { Booking } from '../../domain/booking';
import { hasEnded, isOwn, isPast } from '../../domain/rules';
import { LockIcon, PersonIcon } from '../shared/icons';

export const OWN_COLOR = 'bg-own text-on-own';
export const OTHER_COLOR = 'bg-other text-on-other';

/** Colors of my, other users' and past bookings. */
export function getBookingColor(booking: Booking, now: Date): string {
  if (hasEnded(booking, now)) {
    return 'bg-past text-muted';
  }
  return isOwn(booking) ? OWN_COLOR : OTHER_COLOR;
}

export const OwnerIcon = ({ own }: { own: boolean }) => (own ? <PersonIcon /> : <LockIcon />);

export const getOwnerLabel = (booking: Booking) => (isOwn(booking) ? 'Моя бронь' : 'Чужая бронь');

export function getProgressLabel(booking: Booking, now: Date): string | undefined {
  if (hasEnded(booking, now)) {
    return 'Прошла';
  }
  return isPast(booking, now) ? 'Идёт' : undefined;
}
