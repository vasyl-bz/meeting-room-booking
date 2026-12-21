import type { FreeSlot } from '../../domain/free-slots';
import { formatTimeRange } from './format';
import { blockStyle } from './timeline-scale';

/** Below this height a line of text does not fit. */
const MIN_TEXT_HEIGHT_PX = 18;

interface FreeSlotBlockProps {
  slot: FreeSlot;
  onSelect: (slot: FreeSlot) => void;
}

export function FreeSlotBlock({ slot, onSelect }: FreeSlotBlockProps) {
  const style = blockStyle(slot);
  const time = formatTimeRange(slot);

  if (!slot.bookable) {
    return (
      <li
        style={style}
        className="absolute inset-x-0 flex items-center overflow-hidden rounded-sm bg-surface px-3 text-xs text-muted"
      >
        <span className={style.height < MIN_TEXT_HEIGHT_PX ? 'sr-only' : ''}>
          {time}, меньше 30 минут
        </span>
      </li>
    );
  }

  return (
    <li style={style} className="absolute inset-x-0">
      <button
        type="button"
        onClick={() => onSelect(slot)}
        className="flex size-full items-center gap-2.5 rounded-sm border border-dashed border-muted/50 px-3 text-left text-sm text-muted hover:border-solid hover:border-accent hover:bg-accent-soft hover:text-accent"
      >
        <span className="font-semibold">{time}</span>
        Свободно
        <span className="sr-only">, забронировать</span>
      </button>
    </li>
  );
}
