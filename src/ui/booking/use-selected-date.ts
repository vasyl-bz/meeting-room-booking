import { useEffect, useSyncExternalStore } from 'react';
import { isValidDate } from '../../domain/time';

const PARAM = 'date';

/**
 * Keeps the selected date in the URL (?date=YYYY-MM-DD). A missing or invalid date
 * is replaced with today, so the address can always be shared.
 */
export function useSelectedDate(today: string) {
  const param = useSyncExternalStore(subscribe, readParam);
  const date = param !== null && isValidDate(param) ? param : today;

  useEffect(() => {
    if (readParam() !== date) {
      window.history.replaceState(null, '', urlFor(date));
    }
  }, [date]);

  return [date, selectDate] as const;
}

/** Adds a history entry, so that Back returns to the previous date. */
function selectDate(date: string): void {
  if (date === readParam()) {
    return;
  }
  window.history.pushState(null, '', urlFor(date));
  // pushState does not notify anyone, unlike Back and Forward.
  window.dispatchEvent(new PopStateEvent('popstate'));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}

function readParam(): string | null {
  return new URLSearchParams(window.location.search).get(PARAM);
}

function urlFor(date: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set(PARAM, date);
  return url.href;
}
