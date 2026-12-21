import { addDays } from '../../domain/time';
import { Button } from '../shared/Button';
import { ChevronIcon } from '../shared/icons';
import { DatePicker } from './DatePicker';
import type { View } from './use-schedule-url';

const STEPS = {
  day: { days: 1, previous: 'Предыдущий день', next: 'Следующий день' },
  week: { days: 7, previous: 'Предыдущая неделя', next: 'Следующая неделя' },
};

interface DateNavigationProps {
  view: View;
  date: string;
  today: string;
  onSelect: (date: string) => void;
}

export function DateNavigation({ view, date, today, onSelect }: DateNavigationProps) {
  const { days, previous, next } = STEPS[view];
  return (
    <nav aria-label="Выбор даты" className="flex w-full flex-wrap items-center max-[22.5rem]:text-sm sm:w-auto sm:gap-2">
      <Button
        className="grid w-control shrink-0 place-items-center"
        aria-label={previous}
        onClick={() => onSelect(addDays(date, -days))}
      >
        <ChevronIcon direction="left" />
      </Button>
      <DatePicker
        value={date}
        today={today}
        onChange={onSelect}
        className="min-w-min flex-1 sm:w-40 sm:flex-none"
      />
      <Button
        className="grid w-control shrink-0 place-items-center"
        aria-label={next}
        onClick={() => onSelect(addDays(date, days))}
      >
        <ChevronIcon direction="right" />
      </Button>
      <Button className="px-3 max-[22.5rem]:px-2 sm:px-4" onClick={() => onSelect(today)}>
        Сегодня
      </Button>
    </nav>
  );
}
