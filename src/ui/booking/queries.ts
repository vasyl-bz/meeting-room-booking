import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createBooking, deleteBooking, listBookings, updateBooking } from '../../api/bookings';
import { ApiError } from '../../api/errors';
import type { Booking, BookingInput } from '../../domain/booking';

const ALL_BOOKINGS = ['bookings'];
const bookingsKey = (date: string) => [...ALL_BOOKINGS, date];

export function useBookings(date: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: bookingsKey(date),
    queryFn: ({ signal }) => listBookings(date, signal),
    ...options,
  });
}

/** Reads the loaded days at the moment of the call, not of the last render. */
export function useLoadedDays() {
  const queryClient = useQueryClient();
  return {
    getBookings: (date: string) => queryClient.getQueryData<Booking[]>(bookingsKey(date)) ?? [],
    /** False if the last attempt to load the day failed. */
    isUpToDate: (date: string) =>
      queryClient.getQueryState(bookingsKey(date))?.status === 'success',
  };
}

interface SaveRequest {
  input: BookingInput;
  /** Set when an existing booking is changed. */
  id?: string;
}

export function useSaveBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: SaveRequest) =>
      id === undefined
        ? createBooking(input)
        : // An empty title removes it; a missing one would leave it unchanged.
          updateBooking(id, { ...input, title: input.title ?? '' }),
    onSuccess: (saved) => {
      showSaved(queryClient, saved);
      void queryClient.invalidateQueries({ queryKey: ALL_BOOKINGS });
    },
    onError: async (error) => {
      // Any failure may mean that the schedule on screen is outdated. After a lost
      // connection, the booking may even have been saved.
      const refreshed = queryClient.invalidateQueries({ queryKey: ALL_BOOKINGS });
      if (error instanceof ApiError && error.code === 'CONFLICT') {
        // The message says whether the schedule is updated, so wait for the result.
        // This never throws: a failed refresh is recorded in the state of the query.
        await refreshed;
      }
    },
  });
}

export function useDeleteBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id }: Booking) => deleteBooking(id),
    onSuccess: (_, { id }) => showDeleted(queryClient, id),
    onError: (error, { id }) => {
      if (error instanceof ApiError && error.code === 'NOT_FOUND') {
        showDeleted(queryClient, id);
      }
    },
    // After an error too: the schedule may be outdated, or only the answer was lost.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ALL_BOOKINGS });
    },
  });
}

/** Removes the booking from the loaded days, so that it disappears at once. */
function showDeleted(queryClient: QueryClient, id: string): void {
  queryClient.setQueriesData<Booking[]>({ queryKey: ALL_BOOKINGS }, (bookings) =>
    bookings?.filter((booking) => booking.id !== id),
  );
}

/** Puts the saved booking into the loaded days, so that it appears at once. */
function showSaved(queryClient: QueryClient, saved: Booking): void {
  for (const [key, bookings] of queryClient.getQueriesData<Booking[]>({ queryKey: ALL_BOOKINGS })) {
    if (bookings) {
      const others = bookings.filter(({ id }) => id !== saved.id);
      queryClient.setQueryData(key, key[1] === saved.date ? [...others, saved] : others);
    }
  }
}
