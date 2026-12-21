import { useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import {
  createBooking,
  deleteBooking,
  listBookings,
  listBookingsInRange,
  updateBooking,
} from '../../api/bookings';
import { ApiError } from '../../api/errors';
import type { Booking, BookingInput } from '../../domain/booking';
import { addDays } from '../../domain/time';
import { startOfWeek } from './calendar-grid';

const ALL_BOOKINGS = ['bookings'];
/** Every list is stored under its first and last day, which are the same for a single day. */
const rangeKey = (from: string, to: string) => [...ALL_BOOKINGS, from, to];
const dayKey = (date: string) => rangeKey(date, date);

/**
 * Bookings of one day. If its week is already loaded, they come from there at once,
 * while the day itself is loading.
 */
export function useBookings(date: string, options: { enabled?: boolean } = {}) {
  const queryClient = useQueryClient();
  const { error, isError, isFetching, refetch } = useQuery({
    queryKey: dayKey(date),
    queryFn: ({ signal }) => listBookings(date, signal),
    ...options,
  });
  return { data: findLoadedDay(queryClient, date), error, isError, isFetching, refetch };
}

/** Bookings of the whole week with the date, loaded with one request. */
export function useWeekBookings(date: string) {
  const monday = startOfWeek(date);
  const sunday = addDays(monday, 6);
  return useQuery({
    queryKey: rangeKey(monday, sunday),
    queryFn: ({ signal }) => listBookingsInRange(monday, sunday, signal),
  });
}

/** The latest loaded data for the day: its own or from its week. */
function findLoadedDay(queryClient: QueryClient, date: string): Booking[] | undefined {
  const [latest] = queryClient
    .getQueryCache()
    .findAll({ queryKey: ALL_BOOKINGS })
    .filter(({ queryKey, state }) => state.data !== undefined && covers(queryKey, date))
    .sort(
      (a, b) =>
        b.state.dataUpdatedAt - a.state.dataUpdatedAt ||
        Number(isSingleDay(b.queryKey)) - Number(isSingleDay(a.queryKey)),
    );
  const bookings = latest?.state.data as Booking[] | undefined;
  return bookings?.filter((booking) => booking.date === date);
}

function covers([, from, to]: QueryKey, date: string): boolean {
  return String(from) <= date && date <= String(to);
}

function isSingleDay([, from, to]: QueryKey): boolean {
  return from === to;
}

/** Reads the loaded days at the moment of the call, not of the last render. */
export function useLoadedDays() {
  const queryClient = useQueryClient();
  return {
    getBookings: (date: string) => findLoadedDay(queryClient, date) ?? [],
    /** False if the last attempt to load the day failed. */
    isUpToDate: (date: string) =>
      queryClient.getQueryState(dayKey(date))?.status === 'success',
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

/** Removes the booking from the loaded days and weeks, so that it disappears at once. */
function showDeleted(queryClient: QueryClient, id: string): void {
  queryClient.setQueriesData<Booking[]>({ queryKey: ALL_BOOKINGS }, (bookings) =>
    bookings?.filter((booking) => booking.id !== id),
  );
}

/** Puts the saved booking into the loaded days and weeks, so that it appears at once. */
function showSaved(queryClient: QueryClient, saved: Booking): void {
  for (const [key, bookings] of queryClient.getQueriesData<Booking[]>({ queryKey: ALL_BOOKINGS })) {
    if (bookings) {
      const others = bookings.filter(({ id }) => id !== saved.id);
      queryClient.setQueryData(key, covers(key, saved.date) ? [...others, saved] : others);
    }
  }
}
