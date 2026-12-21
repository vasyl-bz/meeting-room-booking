import type { Booking } from '../../domain/booking';
import type { FormTarget } from './BookingFormDialog';

/** The dialog on screen and what it is about. */
export type OpenDialog = FormTarget | { mode: 'delete'; booking: Booking };
