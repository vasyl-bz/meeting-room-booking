import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../ui/test-render';
import { DemoPanel } from './DemoPanel';
import { createTestServer } from './test-server';

// Tuesday. The seed bookings are placed relative to this day.
const NOW = new Date(2026, 2, 10, 12, 0);
const TOMORROW = '2026-03-11';
const EMPTY_DAY = '2026-03-12';

const { server, store, failures } = createTestServer(NOW);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  store.reset();
  failures.reset();
});
afterEach(() => vi.useRealTimers());
afterAll(() => server.close());

const TITLE = 'Демо: проверка ошибок сервера';
const RESET = 'Сбросить демо-данные';

/** Opens the app with the panel, the same way as main.tsx does. */
async function openApp(date: string) {
  const queryClient = renderApp(`?date=${date}`);
  render(
    <DemoPanel store={store} failures={failures} onReload={() => void queryClient.resetQueries()} />,
  );
  await findSchedule();
  const user = userEvent.setup();
  await user.click(screen.getByText(TITLE));
  return user;
}

const findSchedule = () => screen.findByRole('list', { name: 'Расписание' });
// An open dialog hides the panel from the accessibility tree.
const conflictSwitch = () =>
  screen.getByRole('switch', { name: 'Конфликт при следующем сохранении', hidden: true });
const loadingSwitch = () =>
  screen.getByRole('switch', { name: 'Ошибка загрузки расписания', hidden: true });
const slot = (time: string) =>
  screen.getByRole('button', { name: new RegExp(`^${time}.*Свободно`) });
const button = (name: string) => screen.getByRole('button', { name });
const inForm = () => within(screen.getByRole('dialog'));

it('is collapsed at first, with both switches off', async () => {
  const user = await openApp(EMPTY_DAY);
  expect(conflictSwitch()).toBeVisible();
  expect(conflictSwitch()).not.toBeChecked();
  expect(loadingSwitch()).not.toBeChecked();

  // openApp has expanded the panel, so this click collapses it.
  await user.click(screen.getByText(TITLE));
  expect(conflictSwitch()).not.toBeVisible();
});

describe('conflict switch', () => {
  it('leads through a conflict to another time and a saved booking', async () => {
    const user = await openApp(EMPTY_DAY);
    await user.click(conflictSwitch());
    expect(conflictSwitch()).toBeChecked();

    await user.click(slot('10:00–10:30'));
    await user.type(inForm().getByLabelText('Название (необязательно)'), 'Планёрка');
    await user.click(inForm().getByRole('button', { name: 'Забронировать' }));

    expect(await inForm().findByRole('alert')).toHaveTextContent(
      'Это время только что заняли. Расписание обновлено, выберите другое время.',
    );
    expect(conflictSwitch()).not.toBeChecked();
    expect(inForm().getByLabelText('Название (необязательно)')).toHaveValue('Планёрка');
    expect(within(inForm().getByRole('list', { name: 'Занятое время' })).getByRole('listitem'))
      .toHaveTextContent('10:00–11:00');

    await user.selectOptions(inForm().getByLabelText('Начало'), '11:00');
    await user.click(inForm().getByRole('button', { name: 'Забронировать' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('status', { name: 'Результат действия' })).toHaveTextContent(
      'Бронирование создано: 12 марта, 11:00–12:00',
    );
    const schedule = within(await findSchedule());
    expect(schedule.getByText('Срочная встреча')).toBeInTheDocument();
    expect(schedule.getByText('Планёрка')).toBeInTheDocument();
  });

  it('stays on when there is no room for a competing booking', async () => {
    const user = await openApp(TOMORROW);
    await user.click(conflictSwitch());
    await user.click(screen.getByRole('button', { name: /^Изменить.*Планирование спринта/ }));
    await user.type(inForm().getByLabelText('Название (необязательно)'), ' 2');
    await user.click(inForm().getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(conflictSwitch()).toBeChecked();
    expect(within(await findSchedule()).getByText('Планирование спринта 2')).toBeInTheDocument();
  });
});

describe('loading error switch', () => {
  it('shows the error at once and until it is turned off and the load is repeated', async () => {
    const user = await openApp(TOMORROW);
    await user.click(loadingSwitch());

    expect(await screen.findByText('Не удалось загрузить расписание')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Расписание' })).toBeNull();

    await user.click(button('Повторить'));
    await waitFor(() => expect(button('Повторить')).toBeEnabled());
    expect(screen.getByText('Не удалось загрузить расписание')).toBeInTheDocument();

    await user.click(loadingSwitch());
    expect(screen.getByText('Не удалось загрузить расписание')).toBeInTheDocument();
    await user.click(button('Повторить'));
    await findSchedule();
    expect(screen.queryByText('Не удалось загрузить расписание')).toBeNull();
  });
});

describe('reset', () => {
  const addOwnBooking = () =>
    store.add({
      id: 'own',
      date: TOMORROW,
      start: '13:00',
      end: '14:00',
      title: 'Моя встреча',
      canEdit: true,
    });
  const resetMessage = () => screen.getByRole('status', { name: 'Результат сброса' });

  it('restores the seeds, turns the switches off and says so', async () => {
    addOwnBooking();
    store.remove('seed_1_1');
    const user = await openApp(TOMORROW);
    expect(screen.getByText('Моя встреча')).toBeInTheDocument();
    await user.click(conflictSwitch());
    await user.click(loadingSwitch());
    await screen.findByText('Не удалось загрузить расписание');

    await user.click(button(RESET));
    const dialog = screen.getByRole('alertdialog', { name: 'Сбросить демо-данные?' });
    expect(dialog).toHaveAccessibleDescription(/Созданные вами бронирования.*пропадут/);
    await user.click(within(dialog).getByRole('button', { name: 'Сбросить' }));

    const schedule = within(await findSchedule());
    expect(schedule.getByText('Планирование спринта')).toBeInTheDocument();
    expect(schedule.queryByText('Моя встреча')).toBeNull();
    expect(conflictSwitch()).not.toBeChecked();
    expect(loadingSwitch()).not.toBeChecked();
    await waitFor(() => expect(resetMessage()).toHaveTextContent('Демо-данные восстановлены.'));
    expect(button(RESET)).toHaveFocus();
  });

  it('changes nothing when it is cancelled', async () => {
    addOwnBooking();
    const user = await openApp(TOMORROW);
    await user.click(conflictSwitch());
    await user.click(button(RESET));
    expect(button('Отмена')).toHaveFocus();
    await user.keyboard('{Enter}');

    await waitFor(() => expect(button(RESET)).toHaveFocus());
    expect(store.find('own')).toBeDefined();
    expect(conflictSwitch()).toBeChecked();
    expect(resetMessage()).toBeEmptyDOMElement();
  });
});
