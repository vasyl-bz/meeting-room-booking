import { useEffect, useSyncExternalStore } from 'react';
import { isValidDate } from '../../domain/time';
import { isWithinLimits } from './date-limits';

export type View = 'day' | 'week';

/**
 * Keeps the date and the view in the URL (?date=YYYY-MM-DD&view=week). The day view has
 * no parameter. A missing, invalid or too distant date is replaced with today, so the address can
 * always be shared.
 */
export function useScheduleUrl(today: string) {
  const params = new URLSearchParams(useSyncExternalStore(subscribe, readSearch));
  const param = params.get('date');
  const date = param !== null && isValidDate(param) && isWithinLimits(param) ? param : today;
  const view: View = params.get('view') === 'week' ? 'week' : 'day';

  useEffect(() => {
    const url = urlFor(date, view);
    if (window.location.href !== url) {
      window.history.replaceState(null, '', url);
    }
  }, [date, view]);

  /** Adds a history entry, so that Back returns to the previous date or view. */
  function open(nextDate: string, nextView: View = view): void {
    const url = urlFor(nextDate, nextView);
    if (window.location.href === url) {
      return;
    }
    window.history.pushState(null, '', url);
    // pushState does not notify anyone, unlike Back and Forward.
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  return { date, view, open };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}

const readSearch = () => window.location.search;

function urlFor(date: string, view: View): string {
  const url = new URL(window.location.href);
  url.searchParams.set('date', date);
  if (view === 'week') {
    url.searchParams.set('view', view);
  } else {
    url.searchParams.delete('view');
  }
  return url.href;
}
