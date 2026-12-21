import type { FreeSlot } from '../../domain/free-slots';
import { PlusIcon } from '../shared/icons';
import { formatDayName, formatTimeRange } from './format';
import { getDuration, rangeOf } from './timeline-scale';

/** In shorter gaps, a line of text does not fit. */
const MIN_TEXT_MINUTES = 12;

/** Free time looks empty until hover or focus. Touch screens always show a pale plus. */
const hintClass =
  'opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100';

/** Finds the slot that covers the time of a deleted booking. */
export function findSlotButton(date: string, time: string): HTMLElement | undefined {
  return [
    ...document.querySelectorAll<HTMLElement>(`[data-slot-date="${date}"][data-slot-start]`),
  ].findLast(({ dataset }) => (dataset.slotStart ?? '') <= time);
}

interface FreeSlotBlockProps {
  date: string;
  slot: FreeSlot;
  /** A week column has room only for the plus, and on phones not even for the button. */
  inWeek?: boolean;
  onSelect: (slot: FreeSlot) => void;
}

export function FreeSlotBlock({ date, slot, inWeek = false, onSelect }: FreeSlotBlockProps) {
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
    <li
      style={rangeOf(slot)}
      className={`timeline-block absolute inset-x-0 ${inWeek ? 'compact:hidden' : ''}`}
    >
      <button
        type="button"
        data-slot-date={date}
        data-slot-start={slot.start}
        onClick={() => onSelect(slot)}
        className={`group flex size-full cursor-pointer items-center gap-2 overflow-hidden rounded-block text-left text-sm font-medium text-accent transition-colors -outline-offset-2 hover:bg-tint focus-visible:bg-tint active:bg-tint ${inWeek ? 'justify-center' : 'px-3'}`}
      >
        <span className="sr-only">
          {inWeek && `${formatDayName(date)}, `}
          {time}, Свободно.{' '}
        </span>
        <span className={`touch:opacity-65 ${hintClass}`}>
          <PlusIcon />
        </span>
        <span className={inWeek ? 'sr-only' : hintClass}>Забронировать с {slot.start}</span>
      </button>
    </li>
  );
}
