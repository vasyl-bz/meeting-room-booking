import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoPanel } from '../../mocks/DemoPanel';
import { createTestServer } from '../../mocks/test-server';
import { pickDate, renderApp } from '../test-render';

// Tuesday. The seed bookings are placed relative to this day.
const NOW = new Date(2026, 2, 10, 12, 0);
const TODAY = '2026-03-10';
const TOMORROW = '2026-03-11';
const EMPTY_DAY = '2026-03-12';
const API_URL = 'http://api.test/api/bookings';
const WEEK_REQUEST = 'GET ?from=2026-03-09&to=2026-03-15';

const { server, store, failures, setNow } = createTestServer(NOW);
const requests: string[] = [];

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  server.events.on('request:start', ({ request }) => {
    requests.push(`${request.method} ${new URL(request.url).search}`.trim());
  });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  setNow(NOW);
  store.reset();
  failures.reset();
  requests.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => server.close());

function openPage(search: string) {
  return { queryClient: renderApp(search), user: userEvent.setup() };
}

/** Opens the week and waits for its bookings. */
async function openWeek(date = TODAY) {
  const page = openPage(`?date=${date}&view=week`);
  await findWeek();
  return page;
}

const week = () => screen.getByRole('list', { name: 'Расписание недели' });
const findWeek = async () => {
  await waitFor(() => expect(within(week()).getAllByRole('list')).toHaveLength(7));
  return week();
};
/** Day names in the order of the columns, as announced. */
const dayNames = () =>
  within(week())
    .getAllByRole('heading', { level: 3 })
    .map((title) => within(title).getByRole('button').getAttribute('aria-label'));
const column = (name: string) => within(week()).getByRole('list', { name });
const dayButton = (name: string) => within(week()).getByRole('button', { name });
const heading = () => screen.getByRole('heading', { level: 2 });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const form = () => within(screen.getByRole('dialog'));
const expectClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const findDay = () => screen.findByRole('list', { name: 'Расписание' });

const TODAY_NAME = 'Вторник, 10 марта 2026 г.';
const TOMORROW_NAME = 'Среда, 11 марта 2026 г.';
const EMPTY_NAME = 'Четверг, 12 марта 2026 г.';

describe('view in the URL', () => {
  it('opens the day without the parameter and the week with it', async () => {
    openPage(`?date=${TODAY}`);
    await findDay();
    expect(button('День')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Неделя')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('list', { name: 'Расписание недели' })).toBeNull();
  });

  it.each(['?view=week', '?date=2026-02-30&view=week', '?date=9999-12-31&view=week'])('opens "%s" on today', async (search) => {
    openPage(search);
    await findWeek();
    expect(heading()).toHaveTextContent('9–15 марта 2026 г.');
    expect(new URLSearchParams(window.location.search).get('date')).toBe(TODAY);
  });

  it('drops an unknown view and opens the day', async () => {
    openPage(`?date=${TODAY}&view=month`);
    await findDay();
    expect(window.location.search).toBe(`?date=${TODAY}`);
  });

  it('switches the view and goes back and forward with the browser', async () => {
    const { user } = openPage(`?date=${TODAY}`);
    await findDay();

    await user.click(button('Неделя'));
    expect(window.location.search).toBe(`?date=${TODAY}&view=week`);
    expect(button('Неделя')).toHaveFocus();
    await findWeek();

    act(() => window.history.back());
    await waitFor(() => expect(window.location.search).toBe(`?date=${TODAY}`));
    expect(await findDay()).toBeInTheDocument();
    expect(heading()).toHaveTextContent(TODAY_NAME);

    act(() => window.history.forward());
    await waitFor(() => expect(button('Неделя')).toHaveAttribute('aria-pressed', 'true'));
    expect(await findWeek()).toBeInTheDocument();
  });

  it('moves by week with the arrows and returns with «Сегодня»', async () => {
    const { user } = await openWeek();

    await user.click(button('Следующая неделя'));
    expect(heading()).toHaveTextContent('16–22 марта 2026 г.');
    await user.click(button('Предыдущая неделя'));
    await user.click(button('Предыдущая неделя'));
    expect(heading()).toHaveTextContent('2–8 марта 2026 г.');

    await user.click(button('Сегодня'));
    expect(heading()).toHaveTextContent('9–15 марта 2026 г.');
    expect(window.location.search).toBe(`?date=${TODAY}&view=week`);
  });

  it.each([
    ['2000-01-01', 'Предыдущая неделя', 'Пятница, 31 декабря 1999 г.', 'Суббота, 1 января 2000 г.'],
    ['2100-12-31', 'Следующая неделя', 'Суббота, 1 января 2101 г.', 'Пятница, 31 декабря 2100 г.'],
  ])('shows the week of %s, but goes no further', async (limit, outwards, outside, inside) => {
    const { user } = await openWeek(limit);
    await user.click(button(outwards));
    expect(window.location.search).toBe(`?date=${limit}&view=week`);

    expect(dayButton(outside)).toBeDisabled();
    expect(within(column(outside)).queryByRole('button')).toBeNull();
    expect(dayButton(inside)).toBeEnabled();
  });

  it('reaches the last week from any day of the week before', async () => {
    const { user } = await openWeek('2100-12-26');
    await user.click(button('Следующая неделя'));
    expect(window.location.search).toBe('?date=2100-12-31&view=week');
  });

  it('opens the week of a day picked in the calendar', async () => {
    const { user } = await openWeek();
    await pickDate(user, button(/^Дата/), '2026-03-31');

    expect(window.location.search).toBe('?date=2026-03-31&view=week');
    expect(heading()).toHaveTextContent('30 марта – 5 апреля 2026 г.');
  });

  it('opens a day from its column header, and Back returns to the week', async () => {
    const { user } = await openWeek();
    await user.click(dayButton(TOMORROW_NAME));

    expect(window.location.search).toBe(`?date=${TOMORROW}`);
    expect(heading()).toHaveTextContent(TOMORROW_NAME);
    expect(heading()).toHaveFocus();

    act(() => window.history.back());
    expect(await findWeek()).toBeInTheDocument();
  });

  // The styles hide the focus ring of the heading while this flag is set.
  it('marks a day opened with a pointer, but not one opened with the keyboard', async () => {
    const { user } = await openWeek();
    await user.click(dayButton(TOMORROW_NAME));
    expect(heading()).toHaveFocus();
    expect(document.documentElement).toHaveAttribute('data-pointer');

    act(() => window.history.back());
    await findWeek();
    dayButton(TOMORROW_NAME).focus();
    await user.keyboard('{Enter}');
    expect(heading()).toHaveFocus();
    expect(document.documentElement).not.toHaveAttribute('data-pointer');
  });
});

describe('columns', () => {
  it('shows Monday to Sunday with today marked', async () => {
    await openWeek('2026-03-15');

    expect(dayNames()).toEqual([
      'Понедельник, 9 марта 2026 г.',
      TODAY_NAME,
      TOMORROW_NAME,
      EMPTY_NAME,
      'Пятница, 13 марта 2026 г.',
      'Суббота, 14 марта 2026 г.',
      'Воскресенье, 15 марта 2026 г.',
    ]);
    expect(dayButton(TODAY_NAME)).toHaveAttribute('aria-current', 'date');
    expect(dayButton(TOMORROW_NAME)).not.toHaveAttribute('aria-current');
  });

  it('shows a week across the new year', async () => {
    store.add({ id: 'old', date: '2026-12-31', start: '10:00', end: '11:00', title: 'Итоги' });
    store.add({ id: 'new', date: '2027-01-01', start: '10:00', end: '11:00', title: 'Планы' });
    await openWeek('2027-01-02');

    expect(requests).toEqual(['GET ?from=2026-12-28&to=2027-01-03']);
    expect(heading()).toHaveTextContent('28 декабря 2026 г. – 3 января 2027 г.');
    expect(dayNames()[0]).toBe('Понедельник, 28 декабря 2026 г.');
    expect(dayNames()[6]).toBe('Воскресенье, 3 января 2027 г.');
    expect(column('Четверг, 31 декабря 2026 г.')).toHaveTextContent('Итоги');
    expect(column('Пятница, 1 января 2027 г.')).toHaveTextContent('Планы');
  });

  it('announces the day, the time, the owner and the title of each booking', async () => {
    await openWeek();

    expect(
      within(column(TOMORROW_NAME)).getByText(
        'Среда, 11 марта, 10:00–11:30, Чужая бронь, Обсуждение архитектуры',
      ),
    ).toBeInTheDocument();
    expect(
      within(column(TODAY_NAME)).getByText(
        'Вторник, 10 марта, 09:30–10:30, Моя бронь, Планёрка, Прошла',
      ),
    ).toBeInTheDocument();
  });

  it('keeps a long title complete for screen readers', async () => {
    const title = 'Очень длинное название '.repeat(4).trim();
    store.add({ id: 'long', date: EMPTY_DAY, start: '10:00', end: '10:30', title });
    await openWeek();

    expect(
      within(column(EMPTY_NAME)).getByText(`Четверг, 12 марта, 10:00–10:30, Моя бронь, ${title}`),
    ).toBeInTheDocument();
  });

  it('places bookings on the same scale as the day', async () => {
    await openWeek();
    const item = within(column(TOMORROW_NAME)).getByText(/Чужая бронь, Обсуждение/).closest('li');

    expect(item?.style.getPropertyValue('--from')).toBe('60');
    expect(item?.style.getPropertyValue('--minutes')).toBe('90');
  });

  it('shows the current time in the column of today only', async () => {
    const { user } = await openWeek();
    expect(screen.getByTestId('current-time').closest('li')).toContainElement(
      dayButton(TODAY_NAME),
    );

    await user.click(button('Следующая неделя'));
    await findWeek();
    expect(screen.queryByTestId('current-time')).toBeNull();
  });

  it('offers free time only from now on and nothing in gaps that are too short', async () => {
    await openWeek();
    const free = (name: string) =>
      within(column(name)).queryAllByRole('button', { name: /Свободно/ });

    expect(free('Понедельник, 9 марта 2026 г.')).toHaveLength(0);
    expect(free(TODAY_NAME)[0]).toHaveAccessibleName(/^Вторник, 10 марта, 12:00–12:30, Свободно/);
    expect(free(EMPTY_NAME)).toHaveLength(18);
    expect(within(column(TOMORROW_NAME)).queryByText(/11:30–11:45/)).toBeNull();
  });

  it('goes through the days with Tab, and by time within a day', async () => {
    const { user } = await openWeek();
    const names: string[] = [];
    dayButton(TODAY_NAME).focus();
    for (let step = 0; step < 9; step += 1) {
      names.push(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '');
      await user.tab();
    }

    const times = names.map((name) => /\d\d:\d\d–\d\d:\d\d/.exec(name)?.[0] ?? name);
    expect(times).toEqual([
      TODAY_NAME, '12:00–12:30', '12:30–13:00', '13:00–14:30', '14:30–15:00', '15:45–16:30',
      '16:30–17:30', '17:30–18:00', TOMORROW_NAME,
    ]);
  });
});

describe('requests', () => {
  it('loads the week with one request', async () => {
    await openWeek();
    expect(requests).toEqual([WEEK_REQUEST]);
  });

  it('shows a day from the loaded week at once and refreshes it in the background', async () => {
    const { user } = await openWeek();
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get(API_URL, async ({ request }) => {
        expect(new URL(request.url).search).toBe(`?date=${TOMORROW}`);
        await waiting;
        return HttpResponse.json([
          { id: 'fresh', date: TOMORROW, start: '09:00', end: '10:00', title: 'Новые данные' },
        ]);
      }),
    );
    requests.length = 0;
    // The answer for the day must be newer than the week to replace it.
    vi.setSystemTime(NOW.getTime() + 1000);
    await user.click(dayButton(TOMORROW_NAME));

    const day = screen.getByRole('list', { name: 'Расписание' });
    expect(day).toHaveTextContent('Планирование спринта');
    expect(day).not.toHaveTextContent('Планёрка'); // Bookings of the other days stay out.
    expect(screen.queryByText('Загружаем расписание…')).toBeNull();
    await waitFor(() => expect(requests).toEqual([`GET ?date=${TOMORROW}`]));

    answer();
    expect(await screen.findByText('Новые данные')).toBeInTheDocument();
    expect(day).not.toHaveTextContent('Планирование спринта');
  });

  it('prefers a newer week to a day loaded earlier', async () => {
    const { user } = openPage(`?date=${EMPTY_DAY}`);
    await findDay();
    store.add({ id: 'new', date: EMPTY_DAY, start: '10:00', end: '11:00', title: 'Новая встреча' });

    vi.setSystemTime(NOW.getTime() + 1000);
    await user.click(button('Неделя'));
    await waitFor(() => expect(column(EMPTY_NAME)).toHaveTextContent('Новая встреча'));

    server.use(http.get(API_URL, () => new Promise<never>(() => undefined)));
    await user.click(dayButton(EMPTY_NAME));
    expect(screen.getByRole('list', { name: 'Расписание' })).toHaveTextContent('Новая встреча');
  });

  it('keeps the day from the week when its refresh fails', async () => {
    const { user } = await openWeek();
    server.use(http.get(API_URL, () => HttpResponse.error()));
    await user.click(dayButton(TOMORROW_NAME));

    expect(await screen.findByRole('alert')).toHaveTextContent('показаны прежние данные');
    expect(await findDay()).toHaveTextContent('Планирование спринта');
  });

  it('loads a day outside the loaded week as usual', async () => {
    const { user } = await openWeek();
    await user.click(dayButton('Воскресенье, 15 марта 2026 г.'));
    await user.click(button('Следующий день'));

    expect(await findDay()).toHaveTextContent('Встреча с юристами');
    expect(requests).toContain('GET ?date=2026-03-16');
  });
});

describe('changes', () => {
  /** Checks the week, then the day opened from it: at once and after its refresh. */
  const expectInBothViews = async (
    user: ReturnType<typeof userEvent.setup>,
    dayName: string,
    check: (list: HTMLElement) => void,
  ) => {
    await waitFor(() => check(column(dayName)));
    await user.click(dayButton(dayName));
    check(screen.getByRole('list', { name: 'Расписание' }));
    await waitFor(() => check(screen.getByRole('list', { name: 'Расписание' })));
  };

  it('creates a booking from free time and shows it in both views', async () => {
    const { user } = await openWeek();
    await user.click(button(/^Четверг, 12 марта, 13:00–13:30, Свободно/));
    expect(form().getByLabelText('Начало')).toHaveValue('13:00');
    expect(form().getByLabelText('Дата')).toHaveTextContent('12.03.2026');

    await user.type(form().getByLabelText('Название (необязательно)'), 'Созвон');
    requests.length = 0;
    await user.click(form().getByRole('button', { name: 'Забронировать' }));
    await expectClosed();

    expect(window.location.search).toBe(`?date=${EMPTY_DAY}&view=week`);
    expect(button(/^Изменить: Четверг, 12 марта, 13:00–14:00, Созвон/)).toHaveFocus();
    await waitFor(() => expect(requests).toContain(WEEK_REQUEST));
    await expectInBothViews(user, EMPTY_NAME, (list) => expect(list).toHaveTextContent('Созвон'));
    await waitFor(() => expect(requests).toContain(`GET ?date=${EMPTY_DAY}`));
  });

  it('knows the busy times of the week when the form opens', async () => {
    const { user } = await openWeek();
    await user.click(button(/^Среда, 11 марта, 13:30–14:00, Свободно/));

    // The next booking starts at 14:00, so the usual hour does not fit.
    expect(form().getByLabelText('Окончание')).toHaveValue('14:00');
  });

  it('edits my future booking by a click', async () => {
    const { user } = await openWeek();
    await user.click(button(/^Изменить: Среда, 11 марта, 11:45–12:30/));
    const title = form().getByLabelText('Название (необязательно)');
    expect(title).toHaveValue('Звонок с подрядчиком');
    await user.clear(title);
    await user.type(title, 'Звонок юристу');
    await user.click(form().getByRole('button', { name: 'Сохранить' }));
    await expectClosed();

    await expectInBothViews(user, TOMORROW_NAME, (list) => {
      expect(list).toHaveTextContent('Звонок юристу');
      expect(list).not.toHaveTextContent('Звонок с подрядчиком');
    });
  });

  it('offers no editing of past bookings or those of other users, and no deletion', async () => {
    await openWeek();
    const names = within(week())
      .getAllByRole('button', { name: /^Изменить/ })
      .map((item) => item.textContent);

    expect(names).toHaveLength(7);
    expect(names.join()).not.toMatch(/Планёрка|Обсуждение архитектуры/);
    expect(within(week()).queryByRole('button', { name: /Удалить/ })).toBeNull();
  });

  it('removes a booking deleted in the day from the week too', async () => {
    const { user } = await openWeek();
    await user.click(dayButton(TOMORROW_NAME));
    await user.click(button(/^Удалить.*Планирование спринта/));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Удалить' }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    requests.length = 0;
    await user.click(button('Неделя'));
    expect(column(TOMORROW_NAME)).not.toHaveTextContent('Планирование спринта');
    await waitFor(() => expect(requests).toEqual([WEEK_REQUEST]));
  });

  it('refreshes the week after a conflict and keeps the form', async () => {
    const { user } = await openWeek();
    failures.set({ conflictOnNextSave: true });
    await user.click(button(/^Четверг, 12 марта, 13:00–13:30, Свободно/));
    await user.type(form().getByLabelText('Название (необязательно)'), 'Созвон');
    await user.click(form().getByRole('button', { name: 'Забронировать' }));

    expect(await form().findByRole('alert')).toHaveTextContent('Расписание обновлено');
    expect(form().getByLabelText('Название (необязательно)')).toHaveValue('Созвон');
    await user.click(form().getByRole('button', { name: 'Отмена' }));
    await expectClosed();

    await expectInBothViews(user, EMPTY_NAME, (list) =>
      expect(list).toHaveTextContent('Срочная встреча'),
    );
  });

  it('shows the initial schedule in both views after a demo data reset', async () => {
    store.add({ id: 'extra', date: EMPTY_DAY, start: '10:00', end: '11:00', title: 'Лишняя' });
    const { queryClient, user } = await openWeek();
    render(
      <DemoPanel
        store={store}
        failures={failures}
        onReload={() => void queryClient.resetQueries()}
      />,
    );
    expect(column(EMPTY_NAME)).toHaveTextContent('Лишняя');

    await user.click(screen.getByText('Демо: проверка ошибок сервера'));
    await user.click(button('Сбросить демо-данные'));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Сбросить' }),
    );
    await findWeek();
    await expectInBothViews(user, EMPTY_NAME, (list) =>
      expect(list).not.toHaveTextContent('Лишняя'),
    );
  });
});

describe('states of the week', () => {
  it('shows the days while loading, without bookings', async () => {
    openPage(`?date=${TODAY}&view=week`);

    expect(screen.getByText('Загружаем расписание…')).toHaveRole('status');
    expect(dayNames()).toHaveLength(7);
    expect(within(week()).queryAllByRole('list')).toHaveLength(0);

    await findWeek();
    expect(screen.queryByText('Загружаем расписание…')).toBeNull();
  });

  it('says that a week has no bookings, and still offers its time', async () => {
    await openWeek('2026-04-01');

    expect(screen.getByText('Бронирований нет')).toHaveRole('status');
    expect(within(week()).getAllByRole('button', { name: /Свободно/ })).toHaveLength(7 * 18);
  });

  it('shows an error and loads again on request', async () => {
    failures.set({ loadingError: true });
    const { user } = openPage(`?date=${TODAY}&view=week`);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Не удалось загрузить расписание');
    expect(alert).toHaveTextContent('Сервер временно недоступен. Попробуйте ещё раз.');
    expect(screen.queryByRole('list')).toBeNull();

    failures.set({ loadingError: false });
    await user.click(button('Повторить'));
    expect(await findWeek()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the week when a background refresh fails', async () => {
    const { queryClient } = await openWeek();
    server.use(http.get(API_URL, () => HttpResponse.error()));
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByRole('alert')).toHaveTextContent('показаны прежние данные');
    expect(column(TOMORROW_NAME)).toHaveTextContent('Планирование спринта');
  });
});
