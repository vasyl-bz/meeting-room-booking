import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Booking } from '../../domain/booking';
import { createTestServer } from '../../mocks/test-server';
import { calendar, pickDate, renderApp } from '../test-render';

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
  failures.set({ loadingError: false });
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => server.close());

function openPage(search: string) {
  return { queryClient: renderApp(search), user: userEvent.setup() };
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
    expect(screen.getByRole('button', { name: 'Дата, 11.03.2026' })).toBeInTheDocument();
    expect(await findItem('Планирование спринта')).toBeInTheDocument();
  });

  it.each([
    '',
    '?date=',
    '?date=2026-02-30',
    '?date=tomorrow',
    '?date=1999-12-31',
    '?date=2101-01-01',
    '?date=9999-12-31',
  ])(
    'replaces "%s" with today',
    (search) => {
      const entries = window.history.length;
      openPage(search);

      expect(heading()).toHaveTextContent('Вторник, 10 марта 2026 г.');
      expect(window.location.search).toBe(`?date=${TODAY}`);
      expect(window.history.length).toBe(entries);
    },
  );

  it.each([
    ['2000-01-01', 'Предыдущий день', 'Следующий день', '2000-01-02'],
    ['2100-12-31', 'Следующий день', 'Предыдущий день', '2100-12-30'],
  ])('opens %s, but the arrows go no further', async (limit, outwards, inwards, neighbour) => {
    const { user } = openDay(limit);
    const arrow = screen.getByRole('button', { name: outwards });
    expect(arrow).toHaveAttribute('aria-disabled', 'true');
    await user.click(arrow);
    expect(window.location.search).toBe(`?date=${limit}`);

    await user.click(screen.getByRole('button', { name: inwards }));
    expect(window.location.search).toBe(`?date=${neighbour}`);
  });

  it('changes the date with the buttons and the calendar', async () => {
    const { user } = openDay(TODAY);

    await user.click(screen.getByRole('button', { name: 'Следующий день' }));
    expect(window.location.search).toBe(`?date=${TOMORROW}`);

    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(window.location.search).toBe(`?date=${YESTERDAY}`);

    await pickDate(user, screen.getByRole('button', { name: /^Дата/ }), FULL_DAY);
    expect(window.location.search).toBe(`?date=${FULL_DAY}`);

    await user.click(screen.getByRole('button', { name: 'Сегодня' }));
    expect(window.location.search).toBe(`?date=${TODAY}`);
  });

  it('does not change the date until a day is chosen in the calendar', async () => {
    const { user } = openDay(TODAY);
    const button = screen.getByRole('button', { name: /^Дата/ });

    await user.click(button);
    await user.click(within(calendar()).getByRole('button', { name: 'Следующий месяц' }));
    await user.keyboard('{Escape}');

    expect(window.location.search).toBe(`?date=${TODAY}`);
    expect(button).toHaveAccessibleName('Дата, 10.03.2026');
    expect(button).toHaveFocus();
  });

  it('opens a past day from the calendar', async () => {
    const { user } = openDay(TODAY);
    await pickDate(user, screen.getByRole('button', { name: /^Дата/ }), YESTERDAY);

    expect(window.location.search).toBe(`?date=${YESTERDAY}`);
    expect(await screen.findByText(/^Этот день прошёл/)).toBeInTheDocument();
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

it('shows only the last chosen day when days are switched quickly', async () => {
  const answers = new Map<string, () => void>();
  const signals = new Map<string, AbortSignal>();
  server.use(
    http.get(API_URL, async ({ request }) => {
      const date = new URL(request.url).searchParams.get('date') ?? '';
      signals.set(date, request.signal);
      await new Promise<void>((resolve) => answers.set(date, resolve));
      return HttpResponse.json([
        { id: date, date, start: '09:00', end: '10:00', title: `Встреча ${date}` },
      ]);
    }),
  );
  const asked = (date: string) => waitFor(() => expect(answers.has(date)).toBe(true));
  const { user } = openDay(TOMORROW);
  await asked(TOMORROW);
  answers.get(TOMORROW)?.();
  await findItem(`Встреча ${TOMORROW}`);

  const next = screen.getByRole('button', { name: 'Следующий день' });
  await user.click(next);
  await asked(EMPTY_DAY);
  await user.click(next);
  await asked(FULL_DAY);
  expect(signals.get(EMPTY_DAY)?.aborted).toBe(true);

  // The answer for the skipped day comes first, while the chosen one is still loading.
  answers.get(EMPTY_DAY)?.();
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.getByText('Загружаем расписание…')).toBeInTheDocument();
  expect(screen.queryByText(/^Встреча/)).not.toBeInTheDocument();

  answers.get(FULL_DAY)?.();
  await findItem(`Встреча ${FULL_DAY}`);
  expect(screen.getAllByText(/^Встреча/)).toHaveLength(1);
});

it('moves on to the new day at midnight', async () => {
  const lateEvening = new Date(2026, 2, 10, 23, 59, 30);
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
    now: lateEvening,
    shouldAdvanceTime: true,
  });
  setNow(lateEvening);
  openDay(TODAY);
  expect(
    await screen.findByText('На сегодня свободного времени не осталось.'),
  ).toBeInTheDocument();

  setNow(new Date(2026, 2, 11, 0, 0, 30));
  await act(() => vi.advanceTimersByTimeAsync(60_000));

  // The page stays on the same date, which is yesterday now.
  expect(heading()).toHaveTextContent('Вторник, 10 марта');
  expect(screen.getByText(/^Этот день прошёл/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Забронировать' })).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: 'Сегодня' }));
  expect(heading()).toHaveTextContent('Среда, 11 марта');
  await findTimeline();
  expect(screen.getByRole('button', { name: 'Забронировать' })).toBeEnabled();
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

  it('places bookings by start and duration', async () => {
    openDay(TOMORROW);

    // Minutes from 09:00 and the duration. The styles turn them into pixels.
    const position = ({ style }: HTMLElement) =>
      ['--from', '--minutes'].map((name) => style.getPropertyValue(name));
    expect(position(await findItem('Планирование спринта'))).toEqual(['0', '60']);
    expect(position(await findItem('Обсуждение архитектуры'))).toEqual(['60', '90']);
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
    failures.set({ loadingError: true });
    const { user } = openDay(TOMORROW);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Сервер временно недоступен. Попробуйте ещё раз.');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    failures.set({ loadingError: false });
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

describe('focus after «Повторить»', () => {
  const VIEWS = [
    ['day', `?date=${TOMORROW}`],
    ['week', `?date=${TOMORROW}&view=week`],
  ];

  it.each(VIEWS)('stays on the button until the %s is loaded, then moves to the heading', async (_, search) => {
    failures.set({ loadingError: true });
    const { user } = openPage(search);
    const button = await screen.findByRole('button', { name: 'Повторить' });

    let answer = () => {};
    const waiting = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let requests = 0;
    server.use(
      http.get(API_URL, async () => {
        requests += 1;
        await waiting;
        return HttpResponse.json({ code: 'VALIDATION' }, { status: 422 });
      }),
    );
    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveTextContent('Загружаем…'));
    expect(button).toHaveFocus();
    // Browsers, unlike jsdom, take the focus away from a disabled button.
    expect(button).toBeEnabled();

    answer();
    await waitFor(() => expect(button).toHaveTextContent('Повторить'));
    expect(button).toHaveFocus();
    expect(requests).toBe(1);

    server.resetHandlers();
    failures.set({ loadingError: false });
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(heading()).toHaveFocus();
  });

  it('is left alone if the user has already moved on, and a second press sends nothing', async () => {
    const { queryClient, user } = openDay(TOMORROW);
    await findTimeline();
    server.use(http.get(API_URL, () => HttpResponse.error()));
    await act(() => queryClient.invalidateQueries());

    let answer = () => {};
    const waiting = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let requests = 0;
    server.use(
      http.get(API_URL, async () => {
        requests += 1;
        await waiting;
        return HttpResponse.json([]);
      }),
    );
    await user.dblClick(await screen.findByRole('button', { name: 'Повторить' }));
    const next = screen.getByRole('button', { name: 'Следующий день' });
    act(() => next.focus());

    answer();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(next).toHaveFocus();
    expect(requests).toBe(1);
  });
});

it('scrolls to the current time only when asked, and offers it for today only', async () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  const { user } = openDay(TODAY);
  await findTimeline();
  expect(scroll).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Сейчас 12:00' }));
  expect(scroll.mock.contexts).toEqual([screen.getByTestId('current-time')]);

  await user.click(screen.getByRole('button', { name: 'Следующий день' }));
  await findItem('Планирование спринта');
  expect(screen.queryByRole('button', { name: /^Сейчас/ })).toBeNull();
});

describe('when no free time is left today', () => {
  it('offers tomorrow and moves the focus to its heading', async () => {
    vi.setSystemTime(new Date(2026, 2, 10, 17, 40));
    const { user } = openDay(TODAY);
    expect(await screen.findByText('На сегодня свободного времени не осталось.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Показать завтра' }));
    expect(window.location.search).toBe(`?date=${TOMORROW}`);
    expect(heading()).toHaveFocus();
    await findItem('Планирование спринта');
    expect(screen.queryByRole('button', { name: 'Показать завтра' })).toBeNull();
  });

  it.each([
    ['today with free time', TODAY],
    ['another full day', FULL_DAY],
  ])('does not offer it for %s', async (_, date) => {
    openDay(date);
    await findTimeline();
    expect(screen.queryByRole('button', { name: 'Показать завтра' })).toBeNull();
  });
});
