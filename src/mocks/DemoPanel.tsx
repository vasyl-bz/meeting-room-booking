import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useId, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '../ui/shared/Button';
import { dialogClass, overlayClass } from '../ui/shared/dialog';
import type { FailureSwitches } from './failures';
import type { BookingStore } from './store';

interface DemoPanelProps {
  store: Pick<BookingStore, 'reset'>;
  failures: FailureSwitches;
  /** Makes the app forget the loaded bookings and request them again. */
  onReload: () => void;
}

/** Controls of the mock server. The app itself does not know about this panel. */
export function DemoPanel({ store, failures, onReload }: DemoPanelProps) {
  const { conflictOnNextSave, loadingError } = useSyncExternalStore(
    failures.subscribe,
    failures.get,
  );
  const [message, setMessage] = useState<string>();

  function changeLoadingError(on: boolean) {
    failures.set({ loadingError: on });
    // After switching off, the user restores the schedule with the retry button.
    if (on) {
      onReload();
    }
  }

  function reset() {
    failures.reset();
    store.reset();
    onReload();
  }

  return (
    <aside aria-label="Демо" className="mx-auto max-w-3xl px-4 pb-10">
      <details className="rounded-md border border-line">
        <summary className="min-h-11 cursor-pointer px-4 py-2.5 font-medium">
          Демо: проверка ошибок сервера
        </summary>
        <div className="space-y-5 border-t border-line p-4">
          <Switch
            label="Конфликт при следующем сохранении"
            description="Другой пользователь займёт выбранное вами время, и сервер ответит ошибкой 409. После этого переключатель выключится сам. Если места для чужой брони нет, например вы меняете только название, он останется включённым."
            checked={conflictOnNextSave}
            onChange={(on) => failures.set({ conflictOnNextSave: on })}
          />
          <Switch
            label="Ошибка загрузки расписания"
            description="Расписание не загружается, пока переключатель включён. Чтобы вернуть расписание, выключите его и нажмите «Повторить»."
            checked={loadingError}
            onChange={changeLoadingError}
          />
          <div>
            {/* Above the button, which gets the focus and may be at the edge of the screen.
                Always present, because screen readers announce only changes. */}
            <p role="status" aria-label="Результат сброса" className="mb-2 font-medium">
              {message}
            </p>
            <ResetButton
              onOpen={() => setMessage(undefined)}
              onReset={reset}
              onResetClosed={() => setMessage('Демо-данные восстановлены.')}
            />
          </div>
        </div>
      </details>
    </aside>
  );
}

interface SwitchProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function Switch({ label, description, checked, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-1 font-medium">
        {label}
        <input
          type="checkbox"
          role="switch"
          name={id}
          checked={checked}
          aria-describedby={`${id}-description`}
          onChange={(event) => onChange(event.target.checked)}
          className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border border-muted bg-white p-0.75 before:block before:size-4 before:rounded-full before:bg-muted before:transition-transform checked:border-accent checked:bg-accent checked:before:translate-x-5 checked:before:bg-white motion-reduce:before:transition-none forced-colors:appearance-auto"
        />
      </label>
      <p id={`${id}-description`} className="max-w-prose text-sm text-muted">
        {description}
      </p>
    </div>
  );
}

interface ResetButtonProps {
  onOpen: () => void;
  onReset: () => void;
  /** Called after a reset, once the dialog is gone. Until then, screen readers ignore the page. */
  onResetClosed: () => void;
}

function ResetButton({ onOpen, onReset, onResetClosed }: ResetButtonProps) {
  const confirmed = useRef(false);

  function handleOpenChange(open: boolean) {
    if (open) {
      confirmed.current = false;
      onOpen();
    }
  }

  function confirm() {
    confirmed.current = true;
    onReset();
  }

  return (
    <AlertDialog.Root onOpenChange={handleOpenChange}>
      <AlertDialog.Trigger asChild>
        <Button className="px-4">Сбросить демо-данные</Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClass} />
        <AlertDialog.Content
          className={dialogClass}
          onCloseAutoFocus={() => {
            if (confirmed.current) {
              onResetClosed();
            }
          }}
        >
          <AlertDialog.Title className="mb-3 text-xl font-semibold">
            Сбросить демо-данные?
          </AlertDialog.Title>
          <AlertDialog.Description>
            Созданные вами бронирования и все изменения пропадут. Вернётся исходное расписание,
            переключатели выключатся.
          </AlertDialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button className="px-4">Отмена</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant="danger" className="min-w-32 px-4" onClick={confirm}>
                Сбросить
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
