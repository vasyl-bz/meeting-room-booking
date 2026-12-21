import { useLayoutEffect, useRef } from 'react';
import { Button } from '../shared/Button';
import { ErrorMessage } from '../shared/ErrorMessage';
import { getErrorMessage } from './error-messages';

interface LoadErrorProps {
  error: Error;
  /** The schedule from an earlier load is still on screen. */
  outdated: boolean;
  loading: boolean;
  onRetry: () => void;
  /** Called when the error disappears together with its focused button. Must be stable. */
  onFocusLost: () => void;
}

export function LoadError({ error, outdated, loading, onRetry, onFocusLost }: LoadErrorProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const button = buttonRef.current;
    return () => {
      // The button is still on the page here.
      if (button && document.activeElement === button) {
        onFocusLost();
      }
    };
  }, [onFocusLost]);

  return (
    <ErrorMessage className="mt-5 compact:mt-3">
      <p className="font-semibold">
        {outdated
          ? 'Расписание не обновилось, показаны прежние данные'
          : 'Не удалось загрузить расписание'}
      </p>
      <p className="mt-1">{getErrorMessage(error)}</p>
      <Button
        ref={buttonRef}
        variant="primary"
        className="mt-3 mb-1 px-4"
        aria-disabled={loading}
        onClick={onRetry}
      >
        {loading ? 'Загружаем…' : 'Повторить'}
      </Button>
    </ErrorMessage>
  );
}
