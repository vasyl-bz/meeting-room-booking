import type { FreeSlot } from '../../domain/free-slots';
import { blockStyle } from './timeline-scale';

/** Below this height a line of text does not fit. */
const MIN_TEXT_HEIGHT_PX = 18;

export function FreeSlotBlock({ slot }: { slot: FreeSlot }) {
  const style = blockStyle(slot);
  const time = `${slot.start}–${slot.end}`;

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
        disabled
        className="flex size-full items-center gap-2.5 rounded-sm border border-dashed border-muted/50 px-3 text-left text-sm text-muted"
      >
        <span className="font-semibold">{time}</span>
        Свободно
      </button>
    </li>
  );
}
