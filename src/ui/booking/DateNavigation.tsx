import { addDays } from '../../domain/time';
import { Button } from '../shared/Button';
import { ChevronIcon } from '../shared/icons';
import { DatePicker } from './DatePicker';

interface DateNavigationProps {
  date: string;
  today: string;
  onSelect: (date: string) => void;
}

export function DateNavigation({ date, today, onSelect }: DateNavigationProps) {
  return (
    <nav aria-label="Выбор даты" className="flex w-full items-center gap-1 sm:w-auto sm:gap-2">
      <Button
        className="grid w-control shrink-0 place-items-center"
        aria-label="Предыдущий день"
        onClick={() => onSelect(addDays(date, -1))}
      >
        <ChevronIcon direction="left" />
      </Button>
      <DatePicker
        value={date}
        today={today}
        onChange={onSelect}
        className="min-w-0 flex-1 sm:w-40 sm:flex-none"
      />
      <Button
        className="grid w-control shrink-0 place-items-center"
        aria-label="Следующий день"
        onClick={() => onSelect(addDays(date, 1))}
      >
        <ChevronIcon direction="right" />
      </Button>
      <Button className="px-3 sm:px-4" onClick={() => onSelect(today)}>
        Сегодня
      </Button>
    </nav>
  );
}
