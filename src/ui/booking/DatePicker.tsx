import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
  type RefObject,
} from 'react';
import { addDays, isValidDate } from '../../domain/time';
import { controlClass } from '../shared/Field';
import { CalendarIcon, ChevronIcon } from '../shared/icons';
import { formatFullDate, formatMonth, formatNumericDate, WEEKDAYS } from './format';
import { addMonths, getMonthWeeks, isSameMonth, startOfWeek } from './calendar-grid';
import { clampDate, MAX_DATE, MIN_DATE } from './date-limits';

interface DatePickerProps {
  ref?: Ref<HTMLButtonElement>;
  id?: string;
  value: string;
  today: string;
  /** Earlier days are shown but cannot be chosen. */
  min?: string;
  onChange: (date: string) => void;
  className?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** On the narrowest phones, the button must fit in one row with the arrows. */
const narrowClass = 'max-[22.5rem]:gap-1 max-[22.5rem]:px-2 max-[22.5rem]:text-sm max-[22.5rem]:proportional-nums';

/** Button with a date that opens a calendar. Follows the ARIA date picker dialog pattern. */
export function DatePicker({
  ref,
  value,
  today,
  min = MIN_DATE,
  onChange,
  className = '',
  ...buttonProps
}: DatePickerProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  function closeAndReturnFocus() {
    boxRef.current?.querySelector('button')?.focus();
    setOpen(false);
  }

  function select(date: string) {
    closeAndReturnFocus();
    onChange(date);
  }

  const text = isValidDate(value) ? formatNumericDate(value) : 'Выберите';
  return (
    <div ref={boxRef} className={className}>
      <button
        ref={ref}
        type="button"
        aria-label={`Дата, ${text}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 whitespace-nowrap ${controlClass} ${narrowClass}`}
        {...buttonProps}
      >
        {text}
        <CalendarIcon />
      </button>
      {open && (
        <Calendar
          boxRef={boxRef}
          selected={value}
          today={today}
          min={min}
          onSelect={select}
          onEscape={closeAndReturnFocus}
          onLeave={() => setOpen(false)}
        />
      )}
    </div>
  );
}

interface CalendarProps {
  /** Contains the button and the calendar. */
  boxRef: RefObject<HTMLDivElement | null>;
  selected: string;
  today: string;
  min: string;
  onSelect: (date: string) => void;
  onEscape: () => void;
  onLeave: () => void;
}

function Calendar({ boxRef, selected, today, min, onSelect, onEscape, onLeave }: CalendarProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  /** The only day in the Tab order. It also defines the month on screen. */
  const [current, setCurrent] = useState(isValidDate(selected) ? selected : today);
  // Arrow keys move the focus to the new day; the month buttons keep it.
  const moveFocus = useRef(true);

  // Goes first: nothing inside can get the focus until the panel is shown.
  useLayoutEffect(() => keepNextToButton(panelRef.current, boxRef.current), [boxRef]);

  useLayoutEffect(() => {
    if (moveFocus.current) {
      moveFocus.current = false;
      panelRef.current?.querySelector<HTMLElement>(`[data-date="${current}"]`)?.focus();
    }
  }, [current]);

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        // The form around listens on the document, and must not close too.
        event.stopPropagation();
        event.preventDefault();
        onEscape();
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !boxRef.current?.contains(event.target)) {
        onLeave();
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('pointerdown', handlePointerDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
    };
  }, [boxRef, onEscape, onLeave]);

  function handleDayKey(event: KeyboardEvent) {
    const target = getKeyTarget(event, current);
    if (!target) {
      return;
    }
    event.preventDefault();
    const next = clampDate(target);
    if (next !== current) {
      moveFocus.current = true;
      setCurrent(next);
    }
  }

  const isFirstMonth = isSameMonth(current, MIN_DATE);
  const isLastMonth = isSameMonth(current, MAX_DATE);
  const monthButton =
    'grid size-control cursor-pointer place-items-center rounded-full transition-colors hover:bg-tint hover:text-accent aria-disabled:cursor-default aria-disabled:bg-transparent aria-disabled:text-line';
  return (
    <div
      ref={panelRef}
      // The top layer: a dialog around would cut the panel off.
      popover="manual"
      role="dialog"
      aria-modal="true"
      aria-label="Календарь"
      onKeyDown={keepTabInside}
      className="fixed inset-auto m-0 rounded-control border border-edge bg-surface p-2 text-ink"
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Предыдущий месяц"
          aria-disabled={isFirstMonth}
          onClick={() => !isFirstMonth && setCurrent(addMonths(current, -1))}
          className={monthButton}
        >
          <ChevronIcon direction="left" />
        </button>
        <p id={titleId} aria-live="polite" className="font-semibold">
          {formatMonth(current)}
        </p>
        <button
          type="button"
          aria-label="Следующий месяц"
          aria-disabled={isLastMonth}
          onClick={() => !isLastMonth && setCurrent(addMonths(current, 1))}
          className={monthButton}
        >
          <ChevronIcon direction="right" />
        </button>
      </div>
      <table role="grid" aria-labelledby={titleId} onKeyDown={handleDayKey}>
        <thead>
          <tr>
            {WEEKDAYS.map(({ short, long }) => (
              <th key={short} scope="col" abbr={long} className="h-7 text-xs font-medium text-muted">
                {short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {getMonthWeeks(current).map((week) => (
            <tr key={week[0]}>
              {week.map((date) => (
                <td key={date} role="gridcell" aria-selected={date === selected} className="p-0">
                  <DayButton
                    date={date}
                    selected={date === selected}
                    isToday={date === today}
                    outside={!isSameMonth(date, current)}
                    unavailable={date < min || date > MAX_DATE}
                    focusable={date === current}
                    onSelect={onSelect}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface DayButtonProps {
  date: string;
  selected: boolean;
  isToday: boolean;
  outside: boolean;
  unavailable: boolean;
  focusable: boolean;
  onSelect: (date: string) => void;
}

function DayButton(props: DayButtonProps) {
  const { date, selected, isToday, outside, unavailable, focusable, onSelect } = props;
  const look = selected
    ? 'bg-accent font-semibold text-on-accent -outline-offset-5 outline-on-accent'
    : unavailable
      ? 'cursor-default text-muted line-through -outline-offset-2'
      : `-outline-offset-2 hover:bg-tint hover:text-accent focus-visible:bg-tint focus-visible:text-accent ${outside ? 'text-muted' : ''}`;
  return (
    <button
      type="button"
      data-date={date}
      tabIndex={focusable ? 0 : -1}
      aria-label={formatFullDate(date)}
      aria-current={isToday ? 'date' : undefined}
      // Not disabled: the arrow keys must be able to pass through these days.
      aria-disabled={unavailable}
      onClick={() => {
        if (!unavailable) {
          onSelect(date);
        }
      }}
      className={`grid h-10 w-10 cursor-pointer place-items-center rounded-full text-sm transition-colors touch:h-control touch:w-[min(var(--spacing-control),calc((100vw-2.25rem)/7))] ${look} ${isToday ? 'inset-ring-2 inset-ring-accent' : ''}`}
    >
      {Number(date.slice(8))}
    </button>
  );
}

function getKeyTarget({ key, shiftKey }: KeyboardEvent, date: string): string | undefined {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1);
    case 'ArrowRight':
      return addDays(date, 1);
    case 'ArrowUp':
      return addDays(date, -7);
    case 'ArrowDown':
      return addDays(date, 7);
    case 'Home':
      return startOfWeek(date);
    case 'End':
      return addDays(startOfWeek(date), 6);
    case 'PageUp':
      return addMonths(date, shiftKey ? -12 : -1);
    case 'PageDown':
      return addMonths(date, shiftKey ? 12 : 1);
    default:
      return undefined;
  }
}

/** Tab goes around the month buttons and the current day. */
function keepTabInside(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') {
    return;
  }
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])')];
  const index = stops.findIndex((stop) => stop === document.activeElement);
  const next = stops.at((index + (event.shiftKey ? -1 : 1)) % stops.length);
  event.preventDefault();
  event.stopPropagation();
  next?.focus();
}

const SCREEN_MARGIN_PX = 8;
const BUTTON_GAP_PX = 4;

/** Opens the panel under the button, or above it, and always within the screen. */
function keepNextToButton(panel: HTMLElement | null, button: HTMLElement | null) {
  if (!panel || !button) {
    return undefined;
  }
  function place(panel: HTMLElement, button: HTMLElement) {
    const anchor = button.getBoundingClientRect();
    const maxLeft = document.documentElement.clientWidth - panel.offsetWidth - SCREEN_MARGIN_PX;
    const maxTop = window.innerHeight - panel.offsetHeight - SCREEN_MARGIN_PX;
    const below = anchor.bottom + BUTTON_GAP_PX;
    const above = anchor.top - BUTTON_GAP_PX - panel.offsetHeight;
    const top = below > maxTop && above >= SCREEN_MARGIN_PX ? above : Math.min(below, maxTop);
    panel.style.left = `${Math.max(SCREEN_MARGIN_PX, Math.min(anchor.left, maxLeft))}px`;
    panel.style.top = `${Math.max(SCREEN_MARGIN_PX, top)}px`;
  }
  const update = () => place(panel, button);

  // Older browsers have no popovers. There the panel is only fixed.
  panel.showPopover?.();
  update();
  window.addEventListener('resize', update);
  window.addEventListener('scroll', update, { capture: true, passive: true });
  return () => {
    window.removeEventListener('resize', update);
    window.removeEventListener('scroll', update, { capture: true });
  };
}
