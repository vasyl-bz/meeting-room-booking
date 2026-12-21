import { useEffect } from 'react';

const VISIBLE_MS = 6000;

interface ResultMessageProps {
  message: string | undefined;
  onExpire: () => void;
}

/** The status region is always present, because screen readers announce only its changes. */
export function ResultMessage({ message, onExpire }: ResultMessageProps) {
  useEffect(() => {
    if (message === undefined) {
      return;
    }
    const timer = setTimeout(onExpire, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [message, onExpire]);

  return (
    <div role="status" aria-label="Результат действия">
      {message && (
        <p className="w-fit rounded-control bg-own px-3 py-1.5 text-sm leading-tight font-medium text-on-own">
          {message}
        </p>
      )}
    </div>
  );
}
