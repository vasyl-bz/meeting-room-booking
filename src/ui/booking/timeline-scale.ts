import type { CSSProperties } from 'react';
import { WORK_DAY_START } from '../../domain/booking';
import { toMinutes } from '../../domain/time';

interface TimeRange {
  start: string;
  end: string;
}

/** Position of a time for the timeline-at class. The hour height is set in index.css. */
export function positionOf(time: string): CSSProperties {
  return { '--from': toMinutes(time) - toMinutes(WORK_DAY_START) } as CSSProperties;
}

/** Position and duration for the timeline-block class. */
export function rangeOf(range: TimeRange): CSSProperties {
  return { ...positionOf(range.start), '--minutes': getDuration(range) } as CSSProperties;
}

export function getDuration({ start, end }: TimeRange): number {
  return toMinutes(end) - toMinutes(start);
}
