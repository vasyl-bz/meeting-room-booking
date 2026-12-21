import { z } from 'zod';
import type { Booking, BookingInput } from '../domain/booking';
import { request } from './client';
import { bookingListSchema, bookingSchema, type UpdateBookingBody } from './contract';
import { ApiError } from './errors';

const BASE_PATH = '/api/bookings';

export function listBookings(date: string, signal?: AbortSignal): Promise<Booking[]> {
  return requestList({ date }, signal);
}

/** Loads several days with one request. Both ends are included. */
export function listBookingsInRange(
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<Booking[]> {
  return requestList({ from, to }, signal);
}

async function requestList(
  params: Record<string, string>,
  signal: AbortSignal | undefined,
): Promise<Booking[]> {
  try {
    const query = new URLSearchParams(params).toString();
    return await request(`${BASE_PATH}?${query}`, bookingListSchema, { signal });
  } catch (error) {
    // The list always exists, so 404 means a wrong API address, not a deleted booking.
    if (error instanceof ApiError && error.code === 'NOT_FOUND') {
      throw new ApiError('SERVER_ERROR', error.message, { cause: error });
    }
    throw error;
  }
}

export function createBooking(input: BookingInput): Promise<Booking> {
  return request(BASE_PATH, bookingSchema, { method: 'POST', body: input });
}

export function updateBooking(id: string, changes: UpdateBookingBody): Promise<Booking> {
  return request(bookingPath(id), bookingSchema, { method: 'PATCH', body: changes });
}

export async function deleteBooking(id: string): Promise<void> {
  // The response body does not matter, so any is accepted.
  await request(bookingPath(id), z.unknown(), { method: 'DELETE' });
}

const bookingPath = (id: string) => `${BASE_PATH}/${encodeURIComponent(id)}`;
