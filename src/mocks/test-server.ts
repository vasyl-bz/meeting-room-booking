import { setupServer } from 'msw/node';
import { createFailureSwitches } from './failures';
import { createHandlers } from './handlers';
import { createBookingStore } from './store';

/** Mock server for tests: fixed clock, no delay, data in memory. */
export function createTestServer(initialNow: Date) {
  let current = initialNow;
  const now = () => current;
  const store = createBookingStore(now);
  const failures = createFailureSwitches();
  const server = setupServer(...createHandlers({ store, failures, now, delayMs: 0 }));

  return {
    server,
    store,
    failures,
    setNow: (value: Date) => {
      current = value;
    },
  };
}
