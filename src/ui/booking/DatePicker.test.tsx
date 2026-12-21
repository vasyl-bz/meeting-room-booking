import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { calendar, day } from '../test-render';
import { DatePicker } from './DatePicker';
import { addMonths, getMonthWeeks, startOfWeek } from './calendar-grid';

const TODAY = '2026-03-10'; // Tuesday
const SELECTED = '2026-03-12';

async function openCalendar(value = SELECTED) {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <>
      <DatePicker value={value} today={TODAY} onChange={onChange} />
      <button>Снаружи</button>
    </>,
  );
  await user.click(openButton());
  return { user, onChange };
}

const openButton = () => screen.getByRole('button', { name: /^Дата/ });
const isClosed = () => screen.queryByRole('dialog') === null;
const month = () => within(calendar()).getByText(/^\S+ \d{4}$/).textContent;

describe('month grid', () => {
  it.each([
    ['Monday', '2026-03-09', '2026-03-09'],
    ['Sunday', '2026-03-15', '2026-03-09'],
    ['across a year', '2027-01-01', '2026-12-28'],
  ])('starts the week on Monday: %s', (_, date, monday) => {
    expect(startOfWeek(date)).toBe(monday);
  });

  it.each([
    ['2026-01-31', 1, '2026-02-28'],
    ['2028-01-31', 1, '2028-02-29'],
    ['2026-01-15', -1, '2025-12-15'],
    ['2028-02-29', 12, '2029-02-28'],
  ])('moves %s by %i months to %s', (date, months, expected) => {
    expect(addMonths(date, months)).toBe(expected);
  });

  it('covers the whole month with six full weeks', () => {
    const days = getMonthWeeks('2026-03-10').flat();
    expect(days).toHaveLength(42);
    expect(days[0]).toBe('2026-02-23');
    expect(days.at(-1)).toBe('2026-04-05');
  });
});

describe('calendar', () => {
  it('shows the month in Russian from Monday, with the selected day and today', async () => {
    await openCalendar();

    expect(openButton()).toHaveAttribute('aria-expanded', 'true');
    expect(month()).toBe('Март 2026');
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс',
    ]);
    expect(screen.getByRole('gridcell', { selected: true })).toContainElement(day(SELECTED));
    expect(day(TODAY)).toHaveAttribute('aria-current', 'date');
    expect(day(SELECTED)).toHaveFocus();
  });

  it('shows the panel before moving the focus, since browsers do not focus hidden elements', async () => {
    let focused: Element | null = null;
    const show = vi.spyOn(HTMLElement.prototype, 'showPopover').mockImplementation(function show(
      this: HTMLElement,
    ) {
      focused = document.activeElement;
      this.style.display = 'block';
    });
    await openCalendar();
    show.mockRestore();

    expect(focused).toBe(openButton());
    expect(day(SELECTED)).toHaveFocus();
  });

  it('switches months with the arrows and chooses a day by mouse', async () => {
    const { user, onChange } = await openCalendar();
    const next = within(calendar()).getByRole('button', { name: 'Следующий месяц' });
    await user.click(next);
    expect(month()).toBe('Апрель 2026');
    expect(next).toHaveFocus();

    await user.click(within(calendar()).getByRole('button', { name: 'Предыдущий месяц' }));
    await user.click(within(calendar()).getByRole('button', { name: 'Предыдущий месяц' }));
    expect(month()).toBe('Февраль 2026');
    expect(onChange).not.toHaveBeenCalled();

    await user.click(day('2026-02-20'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-02-20');
    expect(isClosed()).toBe(true);
    expect(openButton()).toHaveFocus();
  });

  it.each([
    ['{ArrowLeft}', '2026-03-11'],
    ['{ArrowRight}', '2026-03-13'],
    ['{ArrowUp}', '2026-03-05'],
    ['{ArrowDown}', '2026-03-19'],
    ['{Home}', '2026-03-09'],
    ['{End}', '2026-03-15'],
    ['{PageUp}', '2026-02-12'],
    ['{PageDown}', '2026-04-12'],
    ['{Shift>}{PageUp}{/Shift}', '2025-03-12'],
    ['{Shift>}{PageDown}{/Shift}', '2027-03-12'],
    ['{ArrowUp}{ArrowUp}', '2026-02-26'],
  ])('%s moves the focus to %s, and Enter chooses it', async (keys, expected) => {
    const { user, onChange } = await openCalendar();
    await user.keyboard(keys);
    expect(day(expected)).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
    expect(isClosed()).toBe(true);
    expect(openButton()).toHaveFocus();
  });

  it.each([
    ['2000-01-20', 'Предыдущий месяц', '{PageUp}{ArrowLeft}', '2000-01-01', '1999-12-31'],
    ['2100-12-20', 'Следующий месяц', '{PageDown}{ArrowRight}', '2100-12-31', '2101-01-01'],
  ])('goes no further than the limit from %s', async (value, arrow, keys, limit, outside) => {
    const { user, onChange } = await openCalendar(value);
    await user.keyboard(keys);
    expect(day(limit)).toHaveFocus();

    const shown = month();
    await user.click(within(calendar()).getByRole('button', { name: arrow }));
    expect(month()).toBe(shown);

    await user.click(day(outside));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(day(limit));
    expect(onChange).toHaveBeenCalledWith(limit);
  });

  it('keeps Tab inside, with one stop for all days', async () => {
    const { user } = await openCalendar();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Предыдущий месяц' })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(day(SELECTED)).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Следующий месяц' })).toHaveFocus();
  });

  it('Escape closes it without a change and returns the focus', async () => {
    const { user, onChange } = await openCalendar();
    await user.keyboard('{ArrowRight}{Escape}');
    expect(isClosed()).toBe(true);
    expect(openButton()).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes on a click outside and on the second click on its button', async () => {
    const { user, onChange } = await openCalendar();
    await user.click(screen.getByRole('button', { name: 'Снаружи' }));
    expect(isClosed()).toBe(true);

    await user.click(openButton());
    expect(isClosed()).toBe(false);
    await user.click(openButton());
    expect(isClosed()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });
});
