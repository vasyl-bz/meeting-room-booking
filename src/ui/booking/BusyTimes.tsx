import type { Booking } from '../../domain/booking';
import { formatShortDate, formatTimeRange } from './format';

interface BusyTimesProps {
  date: string;
  /** Undefined until the day is loaded. */
  bookings: readonly Booking[] | undefined;
  failed: boolean;
}

export function BusyTimes({ date, bookings, failed }: BusyTimesProps) {
  return (
    <div className="col-span-2 rounded-control bg-page px-3 py-2.5 text-sm">
      <p className="font-medium">Занятое время {formatShortDate(date)}</p>
      {bookings ? (
        <BusyList bookings={bookings} />
      ) : (
        <p className="text-muted">
          {failed
            ? 'Не удалось загрузить занятое время. Оно будет проверено при сохранении.'
            : 'Загружаем…'}
        </p>
      )}
    </div>
  );
}

function BusyList({ bookings }: { bookings: readonly Booking[] }) {
  if (bookings.length === 0) {
    return <p className="text-muted">Нет, весь день свободен</p>;
  }
  return (
    <ul aria-label="Занятое время" className="flex flex-wrap gap-x-4">
      {[...bookings]
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((booking) => (
          <li key={booking.id}>{formatTimeRange(booking)}</li>
        ))}
    </ul>
  );
}
