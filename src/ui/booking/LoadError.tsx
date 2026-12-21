import { Button } from '../shared/Button';
import { ErrorMessage } from '../shared/ErrorMessage';
import { getErrorMessage } from './error-messages';

interface LoadErrorProps {
  error: Error;
  /** The schedule from an earlier load is still on screen. */
  outdated: boolean;
  loading: boolean;
  onRetry: () => void;
}

export function LoadError({ error, outdated, loading, onRetry }: LoadErrorProps) {
  return (
    <ErrorMessage className="mt-5 compact:mt-3">
      <p className="font-semibold">
        {outdated
          ? 'Расписание не обновилось, показаны прежние данные'
          : 'Не удалось загрузить расписание'}
      </p>
      <p className="mt-1">{getErrorMessage(error)}</p>
      <Button variant="primary" className="mt-3 mb-1 px-4" disabled={loading} onClick={onRetry}>
        {loading ? 'Загружаем…' : 'Повторить'}
      </Button>
    </ErrorMessage>
  );
}
