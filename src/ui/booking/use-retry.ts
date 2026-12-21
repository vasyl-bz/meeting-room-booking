import { useState } from 'react';

interface LoadState {
  error: Error | null;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * Loads again after an error. Without earlier data, the query drops its error as soon as
 * it starts, and the retry button would disappear together with the focus. So the error
 * is kept until the answer. The id says what is being loaded: a day or a week.
 */
export function useRetry(id: string, { error, isFetching, refetch }: LoadState) {
  const [attempt, setAttempt] = useState<{ id: string; error: Error }>();
  const shownError = error ?? (isFetching && attempt?.id === id ? attempt.error : null);

  async function retry() {
    if (isFetching || !shownError) {
      return;
    }
    const current = { id, error: shownError };
    setAttempt(current);
    await refetch();
    setAttempt((latest) => (latest === current ? undefined : latest));
  }

  return { error: shownError, retry: () => void retry() };
}
