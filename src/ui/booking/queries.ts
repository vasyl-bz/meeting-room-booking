import { useQuery } from '@tanstack/react-query';
import { listBookings } from '../../api/bookings';

export function useBookings(date: string) {
  return useQuery({
    queryKey: ['bookings', date],
    queryFn: ({ signal }) => listBookings(date, signal),
  });
}
