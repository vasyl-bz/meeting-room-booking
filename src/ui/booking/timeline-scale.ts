import { WORK_DAY_END, WORK_DAY_START } from '../../domain/booking';
import { toMinutes } from '../../domain/time';

/** A 30-minute booking gets 60 px: enough for its time, labels and a two-line title. */
const PX_PER_MINUTE = 2;
/** Space between neighbouring blocks. */
const GAP_PX = 2;

const dayStart = toMinutes(WORK_DAY_START);

export const TIMELINE_HEIGHT = (toMinutes(WORK_DAY_END) - dayStart) * PX_PER_MINUTE;

export function offsetOf(time: string): number {
  return (toMinutes(time) - dayStart) * PX_PER_MINUTE;
}

export function blockStyle({ start, end }: { start: string; end: string }) {
  const top = offsetOf(start);
  return { top, height: offsetOf(end) - top - GAP_PX };
}
