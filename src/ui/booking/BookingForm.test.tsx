import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestServer } from '../../mocks/test-server';
import { calendar, day, pickDate, renderApp } from '../test-render';
import { formatNumericDate } from './format';

// Tuesday. The seed bookings are placed relative to this day.
const NOW = new Date(2026, 2, 10, 12, 0);
const TOMORROW = '2026-03-11';
const EMPTY_DAY = '2026-03-12';
const FULL_DAY = '2026-03-13';
const YESTERDAY = '2026-03-09';
const API_URL = 'http://api.test/api/bookings';

const { server, store, failures, setNow } = createTestServer(NOW);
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
  failures.reset();
  requests.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => server.close());

const count = (method: string) => requests.filter((value) => value === method).length;

/** Lets a test skip the timeout, while short waits keep working. */
function fakeTimeouts() {
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
    now: NOW,
    shouldAdvanceTime: true,
  });
}

async function openDay(date: string) {
  renderApp(`?date=${date}`);
  await screen.findByRole('list', { name: 'Расписание' });
  return userEvent.setup();
}

const createButton = () => screen.getByRole('button', { name: 'Забронировать' });
const slot = (time: string) => screen.getByRole('button', { name: new RegExp(`^${time}.*Свободно`) });
const editButton = (title: string) => screen.getByRole('button', { name: new RegExp(`^Изменить.*${title}`) });

const dialog = () => screen.getByRole('dialog');
const field = (label: string) => within(dialog()).getByLabelText(label);
const submitButton = () =>
  within(dialog()).getByRole('button', { name: /^(Забронировать|Сохранить|Сохраняем…)$/ });
const enabledOptions = (label: string) =>
  within(field(label))
    .getAllByRole<HTMLOptionElement>('option')
    .filter((option) => !option.disabled)
    .map((option) => option.value);
const expectClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const findSchedule = () => screen.findByRole('list', { name: 'Расписание' });

function expectValues(title: string, date: string, start: string, end: string) {
  expect(field('Название (необязательно)')).toHaveValue(title);
  expect(field('Дата')).toHaveTextContent(formatNumericDate(date));
  expect(field('Начало')).toHaveValue(start);
  expect(field('Окончание')).toHaveValue(end);
}

describe('opening the form', () => {
  it.each([
    ['one hour', '13:00–13:30', '13:00', '14:00'],
    ['less when there is less room', '13:30–14:00', '13:30', '14:00'],
  ])('a free slot fills in its start and %s', async (_, time, start, end) => {
    const user = await openDay(TOMORROW);
    await user.click(slot(time));

    expect(screen.getByRole('dialog', { name: 'Новое бронирование' })).toBeInTheDocument();
    expectValues('', TOMORROW, start, end);
  });

  it('the main button fills in the first free time', async () => {
    const user = await openDay(TOMORROW);
    await user.click(createButton());

    expectValues('', TOMORROW, '12:30', '13:30');
  });

  it('the main button is disabled for past days', async () => {
    await openDay(YESTERDAY);
    expect(createButton()).toBeDisabled();
  });

  it('asks to choose the time when the day is full', async () => {
    const user = await openDay(FULL_DAY);
    await user.click(createButton());
    expectValues('', FULL_DAY, '', '');

    await user.click(submitButton());
    expect(field('Начало')).toHaveAccessibleDescription('Выберите время начала.');
    expect(field('Окончание')).toHaveAccessibleDescription('Выберите время окончания.');
    expect(count('POST')).toBe(0);
  });

  it('only own future bookings can be edited', async () => {
    await openDay(TOMORROW);

    const names = screen.getAllByRole('button', { name: /^Изменить/ }).map((b) => b.textContent);
    expect(names).toHaveLength(3);
    expect(names.join()).not.toMatch(/архитектуры|сотрудников/);
  });
});

describe('time fields', () => {
  it('shows the busy times and disables unavailable ones', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));

    const busy = within(dialog()).getByRole('list', { name: 'Занятое время' });
    expect(within(busy).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '09:00–10:00', '10:00–11:30', '11:45–12:30', '14:00–16:00', '16:30–17:00',
    ]);
    expect(enabledOptions('Начало')).toEqual([
      '12:30', '12:45', '13:00', '13:15', '13:30', '16:00', '17:00', '17:15', '17:30',
    ]);
    expect(enabledOptions('Окончание')).toEqual(['13:00', '13:15', '13:30', '13:45', '14:00']);
  });

  it('keeps the duration when the start changes, or shortens it', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));

    await user.selectOptions(field('Начало'), '13:00');
    expect(field('Окончание')).toHaveValue('14:00');

    await user.selectOptions(field('Начало'), '13:15');
    expect(field('Окончание')).toHaveValue('14:00');
  });

  it('shows a time outside the 15-minute step', async () => {
    store.add({ id: 'odd', date: EMPTY_DAY, start: '10:07', end: '11:07', canEdit: true });
    const user = await openDay(EMPTY_DAY);
    await user.click(editButton('Без названия'));

    expectValues('', EMPTY_DAY, '10:07', '11:07');
  });

  it('loads the busy times of another date', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));

    await pickDate(user, field('Дата'), EMPTY_DAY);

    expect(await within(dialog()).findByText('Нет, весь день свободен')).toBeInTheDocument();
    expect(enabledOptions('Начало')).toHaveLength(35);
  });
});

describe('saving', () => {
  it('creates a booking, closes the form and announces it', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('13:00–13:30'));
    await user.type(field('Название (необязательно)'), 'Созвон');
    await user.click(submitButton());

    await expectClosed();
    expect(within(await findSchedule()).getByText('Созвон')).toBeInTheDocument();
    expect(await screen.findByRole('status', { name: 'Результат действия' })).toHaveTextContent(
      'Бронирование создано: 11 марта, 13:00–14:00',
    );
    // The slot is gone, so the new booking takes the focus.
    await waitFor(() => expect(editButton('Созвон')).toHaveFocus());
  });

  it('edits a booking and can remove its title', async () => {
    const user = await openDay(TOMORROW);
    await user.click(editButton('Планирование спринта'));
    expectValues('Планирование спринта', TOMORROW, '09:00', '10:00');

    await user.clear(field('Название (необязательно)'));
    await user.selectOptions(field('Окончание'), '09:45');
    await user.click(submitButton());

    await expectClosed();
    expect(store.find('seed_1_1')).toEqual({
      id: 'seed_1_1', date: TOMORROW, start: '09:00', end: '09:45', canEdit: true,
    });
    expect(await screen.findByText(/^Бронирование изменено: 11 марта/)).toBeInTheDocument();
  });

  it('shows the new day after moving a booking to it', async () => {
    const user = await openDay(TOMORROW);
    await user.click(editButton('Планирование спринта'));
    await pickDate(user, field('Дата'), EMPTY_DAY);
    await user.click(submitButton());

    await expectClosed();
    expect(window.location.search).toBe(`?date=${EMPTY_DAY}`);
    expect(document.body).not.toHaveFocus();
    expect(await screen.findByText('Планирование спринта')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    await screen.findByText('Обсуждение архитектуры');
    expect(screen.queryByText('Планирование спринта')).toBeNull();
  });

  it('sends one request for several clicks and shows progress', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    // Holds the request, then lets the usual handler answer it.
    server.use(http.post(API_URL, () => held));
    const user = await openDay(EMPTY_DAY);
    await user.click(createButton());

    const button = submitButton();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveTextContent('Сохраняем…'));
    fireEvent.click(button);
    await user.keyboard('{Escape}');
    expect(dialog()).toBeInTheDocument();

    release();
    await expectClosed();
    expect(count('POST')).toBe(1);
    expect(store.all().filter(({ date }) => date === EMPTY_DAY)).toHaveLength(1);
  });
});

describe('field errors', () => {
  it('are linked to the field and sent nowhere', async () => {
    const user = await openDay(EMPTY_DAY);
    await user.click(createButton());
    fireEvent.change(field('Название (необязательно)'), { target: { value: 'я'.repeat(101) } });
    await user.click(submitButton());

    const title = field('Название (необязательно)');
    await waitFor(() => expect(title).toBeInvalid());
    expect(title).toHaveAccessibleDescription('Название должно быть не длиннее 100 символов.');
    expect(title).toHaveFocus();
    expect(count('POST')).toBe(0);
  });

  it('disappear once a related field fixes them', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));
    // The same time is taken on the full day.
    await pickDate(user, field('Дата'), FULL_DAY);
    await within(dialog()).findByText('Занятое время 13 марта');
    await within(dialog()).findByRole('list', { name: 'Занятое время' });
    await user.click(submitButton());
    await waitFor(() =>
      expect(field('Начало')).toHaveAccessibleDescription('Это время уже занято. Выберите другое.'),
    );

    await pickDate(user, field('Дата'), TOMORROW);
    await waitFor(() => expect(field('Начало')).toBeValid());
  });

  it('checks the time again on submit', async () => {
    const user = await openDay('2026-03-10');
    await user.click(slot('12:00–12:30'));
    expect(field('Начало')).toHaveValue('12:00');

    vi.setSystemTime(new Date(2026, 2, 10, 12, 1));
    await user.click(submitButton());

    await waitFor(() =>
      expect(field('Начало')).toHaveAccessibleDescription(
        'Это время уже прошло. Выберите более позднее начало.',
      ),
    );
    expect(count('POST')).toBe(0);
  });
});

it('does not book yesterday from a form left open over midnight', async () => {
  const user = await openDay('2026-03-10');
  await user.click(createButton());

  vi.setSystemTime(new Date(2026, 2, 11, 0, 0, 5));
  await user.click(submitButton());

  await waitFor(() =>
    expect(field('Дата')).toHaveAccessibleDescription('Нельзя забронировать прошедшую дату.'),
  );
  expect(count('POST')).toBe(0);
});

describe('409 conflict', () => {
  it('keeps the input, refreshes the times and allows another try', async () => {
    failures.set({ conflictOnNextSave: true });
    const user = await openDay(EMPTY_DAY);
    await user.click(slot('10:00–10:30'));
    await user.type(field('Название (необязательно)'), 'Созвон');
    await user.click(submitButton());

    const message = 'Это время только что заняли. Расписание обновлено, выберите другое время.';
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message);
    expectValues('Созвон', EMPTY_DAY, '10:00', '11:00');
    expect(field('Начало')).toHaveFocus();

    // Both the form and the page behind it know about the competing booking.
    expect(within(dialog()).getByText('10:00–11:00')).toBeInTheDocument();
    expect(enabledOptions('Начало')).not.toContain('10:00');
    expect(screen.getByText('Срочная встреча')).toBeInTheDocument();

    await user.selectOptions(field('Начало'), '11:00');
    expect(within(dialog()).queryByRole('alert')).toBeNull();
    expectValues('Созвон', EMPTY_DAY, '11:00', '12:00');

    await user.click(submitButton());
    await expectClosed();
    expect(within(await findSchedule()).getByText('Созвон').closest('li')).toHaveTextContent('11:00–12:00');
    expect(count('POST')).toBe(2);
  });

  it('works the same way for an edit', async () => {
    failures.set({ conflictOnNextSave: true });
    const user = await openDay(TOMORROW);
    await user.click(editButton('Планирование спринта'));
    await pickDate(user, field('Дата'), EMPTY_DAY);
    await user.click(submitButton());

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Это время только что заняли.');
    expectValues('Планирование спринта', EMPTY_DAY, '09:00', '10:00');

    await pickDate(user, field('Дата'), TOMORROW);
    expect(within(dialog()).queryByRole('alert')).toBeNull();
  });
});

describe('409 conflict when the schedule cannot be refreshed', () => {
  const message =
    'Это время только что заняли. Не удалось обновить расписание, выберите другое время или попробуйте ещё раз.';

  it('says so, keeps the input and allows another try', async () => {
    failures.set({ conflictOnNextSave: true });
    const user = await openDay(EMPTY_DAY);
    await user.click(slot('10:00–10:30'));
    await user.type(field('Название (необязательно)'), 'Созвон');
    await waitFor(() => expect(count('GET')).toBe(2));

    failures.set({ loadingError: true });
    await user.click(submitButton());

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message);
    expectValues('Созвон', EMPTY_DAY, '10:00', '11:00');
    expect(field('Начало')).toHaveFocus();

    // The connection is back: the same time is still taken, another one works.
    failures.set({ loadingError: false });
    await user.click(submitButton());
    await waitFor(() =>
      expect(within(dialog()).getByRole('alert')).toHaveTextContent('Расписание обновлено'),
    );
    await user.selectOptions(field('Начало'), '11:00');
    await user.click(submitButton());
    await expectClosed();
  });

  it('appears after the timeout if the refresh hangs', async () => {
    failures.set({ conflictOnNextSave: true });
    const user = await openDay(EMPTY_DAY);
    await user.click(slot('10:00–10:30'));
    await waitFor(() => expect(count('GET')).toBe(2));

    server.use(http.get(API_URL, () => new Promise<never>(() => undefined)));
    fakeTimeouts();
    fireEvent.click(submitButton());
    await waitFor(() => expect(count('GET')).toBe(3));
    expect(within(dialog()).queryByRole('alert')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message);
  });
});

describe('server that does not answer', () => {
  it('shows the network text after 15 seconds, refreshes and lets the user close', async () => {
    server.use(http.post(API_URL, () => new Promise<never>(() => undefined)));
    const user = await openDay(EMPTY_DAY);
    await user.click(slot('10:00–10:30'));
    await user.type(field('Название (необязательно)'), 'Созвон');
    await waitFor(() => expect(count('GET')).toBe(2));

    fakeTimeouts();
    fireEvent.click(submitButton());
    await waitFor(() => expect(count('POST')).toBe(1));
    // The server did save the booking, but its answer was lost.
    store.add({ id: 'late', date: EMPTY_DAY, start: '10:00', end: '11:00', title: 'Созвон', canEdit: true });
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(dialog()).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
    );
    expectValues('Созвон', EMPTY_DAY, '10:00', '11:00');
    expect(count('POST')).toBe(1);

    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await expectClosed();
    expect(within(await findSchedule()).getByText('Созвон')).toBeInTheDocument();
  });

  it('stops loading the schedule after 15 seconds without another try', async () => {
    server.use(http.get(API_URL, () => new Promise<never>(() => undefined)));
    fakeTimeouts();
    renderApp(`?date=${EMPTY_DAY}`);
    await waitFor(() => expect(count('GET')).toBe(1));
    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(await screen.findByRole('alert')).toHaveTextContent('Нет связи с сервером.');
    expect(count('GET')).toBe(1);
  });
});

describe('other errors keep the input and show their own text', () => {
  const failWith = (status: number, code: string) => () => HttpResponse.json({ code }, { status });

  it.each([
    ['403', failWith(403, 'FORBIDDEN'), 'Это бронирование другого пользователя, изменить его нельзя.'],
    ['404', failWith(404, 'NOT_FOUND'), 'Это бронирование уже удалено.'],
    ['422', failWith(422, 'VALIDATION'), 'Проверьте выделенные поля.'],
    [
      'started booking',
      failWith(422, 'ALREADY_STARTED'),
      'Бронирование уже началось или завершилось, изменить его нельзя.',
    ],
    ['server error', failWith(500, 'SERVER_ERROR'), 'Сервер временно недоступен. Попробуйте ещё раз.'],
    [
      'network failure',
      () => HttpResponse.error(),
      'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
    ],
    [
      'invalid response',
      () => HttpResponse.json({ ok: true }),
      'Сервер вернул неожиданный ответ. Попробуйте позже.',
    ],
  ])('%s', async (_, respond, message) => {
    server.use(http.patch(`${API_URL}/:id`, respond));
    const user = await openDay(TOMORROW);
    await user.click(editButton('Звонок с подрядчиком'));
    await user.type(field('Название (необязательно)'), '!');
    // One request for the page and one for the form.
    await waitFor(() => expect(count('GET')).toBe(2));
    await user.click(submitButton());

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message);
    expectValues('Звонок с подрядчиком!', TOMORROW, '11:45', '12:30');
    expect(submitButton()).toHaveFocus();
    // No automatic retry, but the schedule is loaded again.
    expect(count('PATCH')).toBe(1);
    await waitFor(() => expect(count('GET')).toBe(3));
  });

  it('marks the fields named by the server', async () => {
    server.use(
      http.post(API_URL, () =>
        HttpResponse.json(
          { code: 'VALIDATION', violations: [{ code: 'TOO_LONG', field: 'end' }] },
          { status: 422 },
        ),
      ),
    );
    const user = await openDay(EMPTY_DAY);
    await user.click(createButton());
    await user.click(submitButton());

    await waitFor(() =>
      expect(field('Окончание')).toHaveAccessibleDescription('Максимальная длительность — 2 часа.'),
    );
    expect(field('Окончание')).toHaveFocus();
  });
});

describe('closing', () => {
  it('Escape closes the form and returns the focus', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));
    await user.keyboard('{Escape}');

    await expectClosed();
    await waitFor(() => expect(slot('12:30–13:00')).toHaveFocus());
  });

  it('returns the focus even if the browser does not focus buttons on click', async () => {
    await openDay(TOMORROW);
    // Unlike userEvent, fireEvent does not move the focus. Safari behaves this way.
    fireEvent.click(slot('12:30–13:00'));
    fireEvent.keyDown(dialog(), { key: 'Escape' });

    await expectClosed();
    await waitFor(() => expect(slot('12:30–13:00')).toHaveFocus());
  });

  it('Escape closes only the list of times while it is open', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));
    const start = field('Начало');
    start.focus();

    // jsdom has no customizable lists, so the open state is simulated.
    const matches = vi.spyOn(start, 'matches').mockImplementation((query) => query === ':open');
    await user.keyboard('{Escape}');
    expect(dialog()).toBeInTheDocument();

    matches.mockRestore();
    await user.keyboard('{Escape}');
    await expectClosed();
  });

  it('a click outside keeps the form and its input', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));
    await user.type(field('Название (необязательно)'), 'Созвон');

    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    fireEvent.click(document.body);

    expect(field('Название (необязательно)')).toHaveValue('Созвон');
  });

  it('Tab stays inside the form', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('12:30–13:00'));

    for (let i = 0; i < 8; i++) {
      await user.tab();
      expect(dialog()).toContainElement(document.activeElement as HTMLElement);
    }
  });
});

describe('calendar in the form', () => {
  it('Escape closes only the calendar and returns the focus to its button', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('13:00–13:30'));
    const form = screen.getByRole('dialog', { name: 'Новое бронирование' });
    await user.type(field('Название (необязательно)'), 'Созвон');
    await user.click(field('Дата'));
    expect(day(TOMORROW)).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Календарь' })).toBeNull();
    expect(form).toBeInTheDocument();
    expect(field('Дата')).toHaveFocus();
    expectValues('Созвон', TOMORROW, '13:00', '14:00');

    await user.keyboard('{Escape}');
    await expectClosed();
  });

  it('does not let the user choose a past day by mouse or keyboard', async () => {
    const user = await openDay('2026-03-10');
    await user.click(createButton());
    const date = field('Дата');
    await user.click(date);
    expect(day(YESTERDAY)).toHaveAttribute('aria-disabled', 'true');
    expect(day('2026-03-10')).toHaveAttribute('aria-disabled', 'false');

    await user.click(day(YESTERDAY));
    expect(calendar()).toBeInTheDocument();

    day('2026-03-10').focus();
    await user.keyboard('{ArrowLeft}');
    expect(day(YESTERDAY)).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(calendar()).toBeInTheDocument();
    expect(date).toHaveTextContent('10.03.2026');
  });

  it('a click elsewhere in the form closes only the calendar', async () => {
    const user = await openDay(TOMORROW);
    await user.click(slot('13:00–13:30'));
    await user.click(field('Дата'));
    const title = screen.getByLabelText('Название (необязательно)');
    await user.click(title);

    expect(screen.queryByRole('dialog', { name: 'Календарь' })).toBeNull();
    expect(dialog()).toHaveAccessibleName('Новое бронирование');
    expect(title).toHaveFocus();
  });
});
