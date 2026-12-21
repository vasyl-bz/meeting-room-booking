import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { BookingPage } from './booking/BookingPage';

export function App({ queryClient }: { queryClient: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <BookingPage />
    </QueryClientProvider>
  );
}
