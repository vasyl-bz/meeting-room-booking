import { useEffect, useState } from 'react';

const MINUTE_MS = 60_000;

/** Current time, updated at the start of every minute. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setTimeout(update, MINUTE_MS - (Date.now() % MINUTE_MS));
    // Browsers slow down timers in background tabs, so catch up on return.
    document.addEventListener('visibilitychange', update);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [now]);

  return now;
}
