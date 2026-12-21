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
    <div
      role="status"
      aria-label="Результат действия"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-10 flex justify-center"
    >
      {message && (
        <p className="rounded-md bg-ink px-4 py-3 font-medium text-white shadow-lg">{message}</p>
      )}
    </div>
  );
}
