import { setupWorker } from 'msw/browser';
import { createFailureSwitches } from './failures';
import { createHandlers } from './handlers';
import { createBookingStore, type MockStorage } from './store';

const RESPONSE_DELAY_MS = 500;

/** Starts the mock server in the browser. Rejects if the service worker cannot start. */
export async function startMockServer() {
  const now = () => new Date();
  const store = createBookingStore(now, getLocalStorage());
  const failures = createFailureSwitches();
  const worker = setupWorker(
    ...createHandlers({ store, failures, now, delayMs: RESPONSE_DELAY_MS }),
  );

  await worker.start({ onUnhandledFrame: 'bypass' });
  return { store, failures };
}

/** Reading window.localStorage throws when the browser blocks site data. */
function getLocalStorage(): MockStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
