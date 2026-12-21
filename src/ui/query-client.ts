import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/errors';

const MAX_RETRIES = 1;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Only temporary failures are worth another try. After a timeout, the user has
        // already waited long enough.
        retry: (failureCount, error) =>
          failureCount < MAX_RETRIES &&
          error instanceof ApiError &&
          !error.timedOut &&
          (error.code === 'NETWORK' || error.code === 'SERVER_ERROR'),
        // By default, requests wait silently while offline. Send them to show the error.
        networkMode: 'always',
      },
      // A repeated save could create a duplicate, so the user decides.
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
