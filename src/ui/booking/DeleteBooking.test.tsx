import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestServer } from '../../mocks/test-server';
import { renderApp } from '../test-render';

// Tuesday. The seed bookings are placed relative to this day.
const NOW = new Date(2026, 2, 10, 12, 0);
const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const YESTERDAY = '2026-03-09';
const ITEM_URL = 'http://api.test/api/bookings/:id';
const CALL = 'Звонок с подрядчиком'; // own, tomorrow 11:45-12:30
const CALL_ID = 'seed_1_3';

const { server, store, setNow } = createTestServer(NOW);
const requests: string[] = [];

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  server.events.on('request:start', ({ request }) => {
    requests.push(request.method);
  });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  setNow(NOW);
  store.reset();
  requests.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => server.close());

const count = (method: string) => requests.filter((value) => value === method).length;

async function openDay(date: string) {
  renderApp(`?date=${date}`);
  await screen.findByRole('list', { name: 'Расписание' });
  return userEvent.setup();
}

async function openDialog(title = CALL) {
  const user = await openDay(TOMORROW);
  await user.click(deleteButton(title));
  return user;
}

const deleteButton = (title: string) =>
  screen.getByRole('button', { name: new RegExp(`^Удалить.*${title}`) });
const dialog = () => screen.getByRole('alertdialog', { name: 'Удалить бронирование?' });
const button = (name: string) => within(dialog()).getByRole('button', { name });
const expectClosed = () => waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
const expectMessage = (text: string) =>
  waitFor(() =>
    expect(screen.getByRole('status', { name: 'Результат действия' })).toHaveTextContent(text),
  );

describe('delete button', () => {
  it('exists only on own future bookings and names the booking', async () => {
    await openDay(TOMORROW);

    const names = screen.getAllByRole('button', { name: /^Удалить/ }).map((b) => b.textContent);
    expect(names).toEqual([
      'Удалить: 09:00–10:00, Планирование спринта',
      'Удалить: 11:45–12:30, Звонок с подрядчиком',
      'Удалить: 16:30–17:00, Без названия',
    ]);
  });

  it('is missing on own bookings that have started or finished', async () => {
    vi.setSystemTime(new Date(2026, 2, 10, 13, 30));
    await openDay(TODAY);

    const names = screen.getAllByRole('button', { name: /^Удалить/ }).map((b) => b.textContent);
    expect(names).toEqual(['Удалить: 16:30–17:30, Ретроспектива']);
  });

  it('is missing on a past day', async () => {
    await openDay(YESTERDAY);
    expect(screen.queryByRole('button', { name: /^Удалить/ })).toBeNull();
  });
});

describe('confirmation', () => {
  it('describes the booking and focuses the safe button', async () => {
    await openDialog();

    expect(dialog()).toHaveAccessibleDescription(
      /Звонок с подрядчиком.*Среда, 11 марта 2026 г\..*11:45–12:30/,
    );
    expect(button('Отмена')).toHaveFocus();
  });

  it.each([
    ['«Отмена»', '{Enter}'],
    ['Escape', '{Escape}'],
  ])('%s keeps the booking and returns the focus', async (_, key) => {
    const user = await openDialog();
    await user.keyboard(key);

    await expectClosed();
    await waitFor(() => expect(deleteButton(CALL)).toHaveFocus());
    expect(count('DELETE')).toBe(0);
    expect(store.find(CALL_ID)).toBeDefined();
  });
});

describe('successful deletion', () => {
  it('removes the booking, announces it and focuses the freed time', async () => {
    const user = await openDialog();
    await user.click(button('Удалить'));

    await expectClosed();
    expect(screen.queryByText(CALL)).toBeNull();
    expect(store.find(CALL_ID)).toBeUndefined();
    await expectMessage('Бронирование удалено: 11 марта, 11:45–12:30');
    // The gap now starts at 11:30, and this slot covers 11:45.
    expect(screen.getByRole('button', { name: /^11:30–12:00.*Свободно/ })).toHaveFocus();
    await waitFor(() => expect(count('GET')).toBe(2));
  });

  it('sends one request for several presses and shows progress', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(http.delete(ITEM_URL, () => held));
    const user = await openDialog();

    const confirm = button('Удалить');
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm).toHaveTextContent('Удаляем…'));
    fireEvent.click(confirm);
    await user.keyboard('{Escape}');
    expect(dialog()).toBeInTheDocument();

    release();
    await expectClosed();
    expect(count('DELETE')).toBe(1);
  });
});

describe('booking that is already deleted', () => {
  it('closes the dialog, refreshes the schedule and says so', async () => {
    const user = await openDialog();
    store.remove(CALL_ID);
    await user.click(button('Удалить'));

    await expectClosed();
    await expectMessage('Это бронирование уже удалено.');
    expect(screen.queryByText(CALL)).toBeNull();
    expect(screen.getByRole('button', { name: /^11:30–12:00.*Свободно/ })).toHaveFocus();
    await waitFor(() => expect(count('GET')).toBe(2));
  });
});

describe('errors that another attempt cannot fix', () => {
  it.each([
    [403, 'FORBIDDEN', 'Это бронирование другого пользователя, изменить его нельзя.'],
    [422, 'ALREADY_STARTED', 'Бронирование уже началось или завершилось, изменить его нельзя.'],
  ])('%i %s: shows the text and offers only to close', async (status, code, message) => {
    server.use(http.delete(ITEM_URL, () => HttpResponse.json({ code }, { status })));
    const user = await openDialog();
    await user.click(button('Удалить'));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message);
    expect(within(dialog()).getAllByRole('button')).toHaveLength(1);
    expect(button('Закрыть')).toHaveFocus();
    await waitFor(() => expect(count('GET')).toBe(2));

    await user.keyboard('{Enter}');
    await expectClosed();
    await waitFor(() => expect(deleteButton(CALL)).toHaveFocus());
  });

  it('keeps the focus on the page if the booking started while the dialog was open', async () => {
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
      now: new Date(2026, 2, 10, 12, 59),
      shouldAdvanceTime: true,
    });
    await openDay(TODAY);
    fireEvent.click(deleteButton('Демо для заказчика'));
    setNow(new Date(2026, 2, 10, 13, 1));
    // Minute by minute: the page sets its next timer only after it has rendered.
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    fireEvent.click(button('Удалить'));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('уже началось');
    fireEvent.click(button('Закрыть'));
    await expectClosed();
    // The buttons of the booking are gone, and so is the free time before it.
    await waitFor(() => expect(screen.getByRole('heading', { level: 2 })).toHaveFocus());
  });
});

describe('temporary errors', () => {
  it.each([
    [
      'server error',
      () => HttpResponse.json({}, { status: 500 }),
      'Сервер временно недоступен. Попробуйте ещё раз.',
    ],
    [
      'network failure',
      () => HttpResponse.error(),
      'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
    ],
  ])('%s: keeps the dialog open and allows another try', async (_, respond, message) => {
    server.use(http.delete(ITEM_URL, respond, { once: true }));
    const user = await openDialog();
    await user.click(button('Удалить'));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message);
    expect(count('DELETE')).toBe(1);
    expect(button('Повторить')).toHaveFocus();
    expect(button('Отмена')).toBeInTheDocument();
    await waitFor(() => expect(count('GET')).toBe(2));

    await user.click(button('Повторить'));
    await expectClosed();
    await expectMessage('Бронирование удалено');
  });

  it('after a lost answer, another try finds the booking already deleted', async () => {
    server.use(
      http.delete(
        ITEM_URL,
        () => {
          store.remove(CALL_ID);
          return HttpResponse.error();
        },
        { once: true },
      ),
    );
    const user = await openDialog();
    await user.click(button('Удалить'));
    await user.click(await within(dialog()).findByRole('button', { name: 'Повторить' }));

    await expectClosed();
    await expectMessage('Это бронирование уже удалено.');
  });
});
