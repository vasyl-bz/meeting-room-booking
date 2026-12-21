import type { ComponentProps } from 'react';
import type { TimeOption } from '../../domain/time-options';
import { controlClass } from '../shared/Field';

interface TimeSelectProps extends Omit<ComponentProps<'select'>, 'value'> {
  value: string;
  options: readonly TimeOption[];
}

export function TimeSelect({ value, options, ...props }: TimeSelectProps) {
  return (
    <select value={value} className={controlClass} {...props}>
      {value === '' && <option value="">Выберите</option>}
      {withCurrent(options, value).map(({ time, available }) => (
        <option key={time} value={time} disabled={!available}>
          {time}
        </option>
      ))}
    </select>
  );
}

/** Keeps the chosen time visible even if it is off the 15-minute step, such as 10:07. */
function withCurrent(options: readonly TimeOption[], value: string): readonly TimeOption[] {
  if (value === '' || options.some(({ time }) => time === value)) {
    return options;
  }
  return [...options, { time: value, available: true }].sort((a, b) => a.time.localeCompare(b.time));
}
