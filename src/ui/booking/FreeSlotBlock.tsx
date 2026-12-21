import type { FreeSlot } from '../../domain/free-slots';
import { PlusIcon } from '../shared/icons';
import { formatTimeRange } from './format';
import { getDuration, rangeOf } from './timeline-scale';

/** In shorter gaps, a line of text does not fit. */
const MIN_TEXT_MINUTES = 12;

/** Free time looks empty until hover or focus. Touch screens always show a pale plus. */
const hintClass =
  'opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100';

/** Lets the page find the slot that covers the time of a deleted booking. */
const START_ATTRIBUTE = 'data-slot-start';

export function findSlotButton(time: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(`[${START_ATTRIBUTE}]`)].findLast(
    (button) => (button.getAttribute(START_ATTRIBUTE) ?? '') <= time,
  );
}

interface FreeSlotBlockProps {
  slot: FreeSlot;
  onSelect: (slot: FreeSlot) => void;
}

export function FreeSlotBlock({ slot, onSelect }: FreeSlotBlockProps) {
  const time = formatTimeRange(slot);

  if (!slot.bookable) {
    return (
      <li
        style={rangeOf(slot)}
        className="timeline-block absolute inset-x-0 flex items-center overflow-hidden px-3 text-xs text-muted"
      >
        <span className={getDuration(slot) < MIN_TEXT_MINUTES ? 'sr-only' : ''}>
          {time}, меньше 30 минут
        </span>
      </li>
    );
  }

  return (
    <li style={rangeOf(slot)} className="timeline-block absolute inset-x-0">
      <button
        type="button"
        {...{ [START_ATTRIBUTE]: slot.start }}
        onClick={() => onSelect(slot)}
        className="group flex size-full cursor-pointer items-center gap-2 rounded-block px-3 text-left text-sm font-medium text-accent transition-colors -outline-offset-2 hover:bg-tint focus-visible:bg-tint active:bg-tint"
      >
        <span className="sr-only">{time}, Свободно. </span>
        <span className={`touch:opacity-65 ${hintClass}`}>
          <PlusIcon />
        </span>
        <span className={hintClass}>Забронировать с {slot.start}</span>
      </button>
    </li>
  );
}
