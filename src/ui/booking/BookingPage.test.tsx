import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Booking } from '../../domain/booking';
import { createTestServer } from '../../mocks/test-server';
import { App } from '../App';
import { createQueryClient } from '../query-client';

// Tuesday. The seed bookings are placed relative to this day.
const NOW = new Date(2026, 2, 10, 12, 0);
const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const EMPTY_DAY = '2026-03-12';
const FULL_DAY = '2026-03-13';
const YESTERDAY = '2026-03-09';
const API_URL = 'http://api.test/api/bookings';

const { server, store, failures, setNow } = createTestServer(NOW);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  setNow(NOW);
  store.reset();
  failures.loadingError = false;
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => server.close());

function openPage(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  const queryClient = createQueryClient();
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retryDelay: 0 } });
  render(<App queryClient={queryClient} />);
  return { queryClient, user: userEvent.setup() };
}

const openDay = (date: string) => openPage(`?date=${date}`);
const findTimeline = () => screen.findByRole('list', { name: 'Расписание' });
const findItem = async (text: string) => {
  const item = within(await findTimeline()).getByText(text).closest('li');
  if (!item) throw new Error(`No timeline item with "${text}"`);
  return item;
};
const heading = () => screen.getByRole('heading', { level: 2 });

describe('date in the URL', () => {
  it('opens the date from the URL and shows it in full', async () => {
    openDay(TOMORROW);

    expect(heading()).toHaveTextContent('Среда, 11 марта 2026 г.');
    expect(screen.getByLabelText('Дата')).toHaveValue(TOMORROW);
    expect(await findItem('Планирование спринта')).toBeInTheDocument();
  });

  it.each(['', '?date=', '?date=2026-02-30', '?date=tomorrow'])(
    'replaces "%s" with today',
    (search) => {
      const entries = window.history.length;
      openPage(search);

      expect(heading()).toHaveTextContent('Вторник, 10 марта 2026 г.');
      expect(window.location.search).toBe(`?date=${TODAY}`);
      expect(window.history.length).toBe(entries);
    },
  );

  it('changes the date with the buttons and the field', async () => {
    const { user } = openDay(TODAY);

    await user.click(screen.getByRole('button', { name: 'Следующий день' }));
    expect(window.location.search).toBe(`?date=${TOMORROW}`);

    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(window.location.search).toBe(`?date=${YESTERDAY}`);

    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: FULL_DAY } });
    expect(window.location.search).toBe(`?date=${FULL_DAY}`);

    await user.click(screen.getByRole('button', { name: 'Сегодня' }));
    expect(window.location.search).toBe(`?date=${TODAY}`);
  });

  it('does not change the date while the year is being typed or the field is empty', () => {
    openDay(TODAY);
    const field = screen.getByLabelText('Дата');

    fireEvent.change(field, { target: { value: '0202-03-11' } });
    expect(field).toHaveValue('0202-03-11');
    fireEvent.change(field, { target: { value: '' } });
    expect(window.location.search).toBe(`?date=${TODAY}`);

    fireEvent.blur(field);
    expect(field).toHaveValue(TODAY);
  });

  it('follows the browser Back and Forward buttons', async () => {
    const { user } = openDay(TODAY);
    await user.click(screen.getByRole('button', { name: 'Следующий день' }));

    act(() => window.history.back());
    await waitFor(() => expect(heading()).toHaveTextContent('Вторник, 10 марта'));

    act(() => window.history.forward());
    await waitFor(() => expect(heading()).toHaveTextContent('Среда, 11 марта'));
    expect(await findItem('Планирование спринта')).toBeInTheDocument();
  });
});

describe('timeline', () => {
  it('lists bookings and free slots in time order', async () => {
    openDay(TOMORROW);

    const items = within(await findTimeline()).getAllByRole('listitem');
    const times = items.map((item) => /\d\d:\d\d–\d\d:\d\d/.exec(item.textContent)?.[0]);
    expect(times).toEqual([
      '09:00–10:00', '10:00–11:30', '11:30–11:45', '11:45–12:30', '12:30–13:00', '13:00–13:30',
      '13:30–14:00', '14:00–16:00', '16:00–16:30', '16:30–17:00', '17:00–17:30', '17:30–18:00',
    ]);
  });

  it('makes height proportional to duration', async () => {
    openDay(TOMORROW);

    // 2 px per minute minus a 2 px gap between blocks.
    expect(await findItem('Планирование спринта')).toHaveStyle({ top: '0px', height: '118px' });
    expect(await findItem('Обсуждение архитектуры')).toHaveStyle({ top: '120px', height: '178px' });
  });

  it('shows free slots as buttons and short gaps as text', async () => {
    openDay(TOMORROW);
    await findTimeline();

    expect(screen.getByRole('button', { name: /12:30–13:00.*Свободно/ })).toBeEnabled();
    expect(screen.getByText('11:30–11:45, меньше 30 минут')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /11:30/ })).not.toBeInTheDocument();
  });

  it('shows the current time line on today only', async () => {
    const { user } = openDay(TODAY);
    await findTimeline();
    expect(screen.getByTestId('current-time')).toHaveTextContent('12:00');

    await user.click(screen.getByRole('button', { name: 'Следующий день' }));
    await findItem('Планирование спринта');
    expect(screen.queryByTestId('current-time')).not.toBeInTheDocument();
  });

  it('removes free slots as time passes', async () => {
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
      now: NOW,
      shouldAdvanceTime: true,
    });
    openDay(TODAY);
    expect(await screen.findByRole('button', { name: /^12:00–12:30/ })).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(60_000));

    expect(screen.queryByRole('button', { name: /^12:00/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^12:15–13:00/ })).toBeInTheDocument();
    expect(screen.getByTestId('current-time')).toHaveTextContent('12:01');
  });
});

describe('bookings', () => {
  it('labels own and other bookings in words', async () => {
    openDay(TOMORROW);

    expect(await findItem('Планирование спринта')).toHaveTextContent('Моя бронь');
    expect(await findItem('Обсуждение архитектуры')).toHaveTextContent('Чужая бронь');
  });

  it('labels finished bookings and those in progress', async () => {
    vi.setSystemTime(new Date(2026, 2, 10, 13, 30));
    openDay(TODAY);

    expect(await findItem('Планёрка')).toHaveTextContent('Прошла');
    expect(await findItem('Демо для заказчика')).toHaveTextContent('Идёт');
    expect(await findItem('Ретроспектива')).not.toHaveTextContent(/Прошла|Идёт/);
  });

  it('offers no actions on past bookings or those of other users', async () => {
    openDay(TODAY);

    for (const title of ['Планёрка', 'Синхронизация с дизайнерами']) {
      expect(within(await findItem(title)).queryByRole('button')).not.toBeInTheDocument();
    }
  });

  it('shows a placeholder for a missing title and keeps a long one complete', async () => {
    const title = 'Очень длинное название '.repeat(4).trim();
    const booking: Booking = { id: 'long', date: TOMORROW, start: '17:00', end: '17:30', title };
    store.add(booking);
    openDay(TOMORROW);

    expect(await findItem('Без названия')).toHaveTextContent('16:30–17:00');
    expect(await findItem(title)).toHaveTextContent('17:00–17:30');
  });
});

describe('long titles', () => {
  // jsdom has no layout, so the text heights are set by hand.
  function setTextHeights(content: number, visible: number) {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(content);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(visible);
  }

  it('lets the keyboard expand a cut-off title of another user', async () => {
    setTextHeights(54, 36);
    const { user } = openDay(TOMORROW);
    await findTimeline();
    const title = screen.getByRole('button', { name: 'Обсуждение архитектуры' });
    expect(title).toHaveAttribute('aria-expanded', 'false');

    title.focus();
    await user.keyboard('{Enter}');
    expect(title).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Enter}');
    expect(title).toHaveAttribute('aria-expanded', 'false');
  });

  it('adds no button when the title fits', async () => {
    setTextHeights(18, 18);
    openDay(TOMORROW);
    await findTimeline();

    expect(screen.queryByRole('button', { name: 'Обсуждение архитектуры' })).toBeNull();
  });
});

describe('states of the day', () => {
  it('shows loading first', async () => {
    openDay(TOMORROW);

    expect(screen.getByText('Загружаем расписание…')).toHaveRole('status');
    await findTimeline();
    expect(screen.queryByText('Загружаем расписание…')).not.toBeInTheDocument();
  });

  it.each([
    ['an empty day', EMPTY_DAY, 'На этот день бронирований пока нет.', 18],
    ['a full day', FULL_DAY, 'Весь день занят. Выберите другую дату.', 0],
    ['a past day', YESTERDAY, 'Этот день прошёл, доступен только просмотр.', 0],
    ['an empty past day', '2026-03-08', 'Этот день прошёл, бронирований не было.', 0],
  ])('describes %s', async (_, date, message, freeSlots) => {
    openDay(date);

    const timeline = await findTimeline();
    expect(screen.getByText(message)).toHaveRole('status');
    expect(within(timeline).queryAllByRole('button', { name: /Свободно/ })).toHaveLength(freeSlots);
  });

  it('says when no time is left today', async () => {
    vi.setSystemTime(new Date(2026, 2, 10, 17, 40));
    openDay(TODAY);

    expect(await screen.findByText('На сегодня свободного времени не осталось.')).toBeInTheDocument();
  });

  it('shows an error and loads again on request', async () => {
    failures.loadingError = true;
    const { user } = openDay(TOMORROW);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Сервер временно недоступен. Попробуйте ещё раз.');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    failures.loadingError = false;
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await findItem('Планирование спринта')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the schedule when a background refresh fails', async () => {
    const { queryClient, user } = openDay(TOMORROW);
    await findTimeline();

    server.use(http.get(API_URL, () => HttpResponse.error()));
    await act(() => queryClient.invalidateQueries());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('показаны прежние данные');
    expect(alert).toHaveTextContent('Нет связи с сервером.');
    expect(await findItem('Планирование спринта')).toBeInTheDocument();

    server.resetHandlers();
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
