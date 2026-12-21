import { useState } from 'react';
import { addDays, isValidDate } from '../../domain/time';
import { Button } from '../shared/Button';
import { ChevronIcon } from '../shared/icons';

interface DateNavigationProps {
  date: string;
  today: string;
  onSelect: (date: string) => void;
}

export function DateNavigation({ date, today, onSelect }: DateNavigationProps) {
  // While a year is typed, the field reports dates such as 0002-03-10. They stay
  // here until the date is complete, so that typing does not change the page.
  const [draft, setDraft] = useState<string | null>(null);

  function handleChange(value: string) {
    if (isValidDate(value) && value >= '1000') {
      setDraft(null);
      onSelect(value);
    } else {
      setDraft(value);
    }
  }

  return (
    <nav aria-label="Выбор даты" className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <Button
        className="grid w-11 place-items-center"
        aria-label="Предыдущий день"
        onClick={() => onSelect(addDays(date, -1))}
      >
        <ChevronIcon direction="left" />
      </Button>
      <input
        type="date"
        aria-label="Дата"
        className="min-h-11 min-w-0 flex-1 basis-30 rounded-md border border-muted/60 bg-white px-2 hover:border-accent sm:flex-none sm:basis-auto sm:px-3"
        value={draft ?? date}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => setDraft(null)}
      />
      <Button
        className="grid w-11 place-items-center"
        aria-label="Следующий день"
        onClick={() => onSelect(addDays(date, 1))}
      >
        <ChevronIcon direction="right" />
      </Button>
      <Button className="px-3 sm:px-4" onClick={() => onSelect(today)}>Сегодня</Button>
    </nav>
  );
}
