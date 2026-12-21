import { useEffect, useRef, type ComponentProps } from 'react';
import type { TimeOption } from '../../domain/time-options';
import { controlClass } from '../shared/Field';

interface TimeSelectProps extends Omit<ComponentProps<'select'>, 'value' | 'ref'> {
  ref?: (select: HTMLSelectElement | null) => void;
  value: string;
  options: readonly TimeOption[];
}

export function TimeSelect({ ref, value, options, ...props }: TimeSelectProps) {
  const selectRef = useRef<HTMLSelectElement>(null);
  useEffect(() => (selectRef.current ? keepListEvents(selectRef.current) : undefined), []);

  return (
    <select
      ref={(select) => {
        selectRef.current = select;
        ref?.(select);
      }}
      value={value}
      className={`time-select w-full ${controlClass}`}
      {...props}
    >
      {value === '' && <option value="">Выберите</option>}
      {withCurrent(options, value).map(({ time, available }) => (
        <option key={time} value={time} disabled={!available}>
          {time}
        </option>
      ))}
    </select>
  );
}

/**
 * A customizable list is a part of the page, so the dialog around it reacts to its events:
 * Escape would close the whole form, and the scroll lock would stop the list from
 * scrolling. While the list is open, hides these events from the dialog.
 */
function keepListEvents(select: HTMLSelectElement) {
  const stopIfOpen = (event: Event) => {
    if (isOpen(select) && (!(event instanceof KeyboardEvent) || event.key === 'Escape')) {
      event.stopPropagation();
    }
  };
  // The dialog listens on the document in the capture phase. Only the window is earlier.
  window.addEventListener('keydown', stopIfOpen, { capture: true });
  select.addEventListener('wheel', stopIfOpen, { passive: true });
  select.addEventListener('touchmove', stopIfOpen, { passive: true });
  return () => {
    window.removeEventListener('keydown', stopIfOpen, { capture: true });
    select.removeEventListener('wheel', stopIfOpen);
    select.removeEventListener('touchmove', stopIfOpen);
  };
}

function isOpen(select: HTMLSelectElement): boolean {
  try {
    return select.matches(':open');
  } catch {
    // The browser does not know :open, so it has no customizable lists either.
    return false;
  }
}

/** Keeps the chosen time visible even if it is off the 15-minute step, such as 10:07. */
function withCurrent(options: readonly TimeOption[], value: string): readonly TimeOption[] {
  if (value === '' || options.some(({ time }) => time === value)) {
    return options;
  }
  return [...options, { time: value, available: true }].sort((a, b) => a.time.localeCompare(b.time));
}
