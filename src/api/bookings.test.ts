import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestServer } from '../mocks/test-server';
import {
  createBooking,
  deleteBooking,
  listBookings,
  listBookingsInRange,
  updateBooking,
} from './bookings';

const URL = 'http://api.test/api/bookings';
const TOMORROW = '2026-03-11';
const input = { date: '2026-03-12', start: '10:00', end: '11:00' };

const { server, store } = createTestServer(new Date(2026, 2, 10, 12, 0));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => store.reset());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('successful requests', () => {
  it('creates, lists, updates and deletes a booking', async () => {
    const created = await createBooking({ ...input, title: 'Созвон' });
    expect(created).toMatchObject({ ...input, title: 'Созвон', canEdit: true });
    expect(await listBookings(input.date)).toEqual([created]);

    const updated = await updateBooking(created.id, { title: '' });
    expect(updated).not.toHaveProperty('title');

    await expect(deleteBooking(created.id)).resolves.toBeUndefined();
    expect(await listBookings(input.date)).toEqual([]);
  });
});

it('loads several days with one request', async () => {
  const urls: string[] = [];
  server.events.on('request:start', ({ request }) => void urls.push(request.url));
  const bookings = await listBookingsInRange('2026-03-09', '2026-03-10');
  server.events.removeAllListeners();

  expect(urls).toEqual([`${URL}?from=2026-03-09&to=2026-03-10`]);
  expect(new Set(bookings.map(({ date }) => date))).toEqual(new Set(['2026-03-09', '2026-03-10']));
});

describe('errors reported by the server', () => {
  it.each([
    ['VALIDATION', () => createBooking({ ...input, end: '10:15' })],
    ['FORBIDDEN', () => updateBooking('seed_1_2', { title: 'x' })],
    ['ALREADY_STARTED', () => deleteBooking('seed_0_1')],
    ['NOT_FOUND', () => deleteBooking('missing')],
    ['CONFLICT', () => createBooking({ date: TOMORROW, start: '09:30', end: '10:30' })],
  ])('%s', async (code, send) => {
    await expect(send()).rejects.toMatchObject({ name: 'ApiError', code });
  });

  it('passes on the broken rules', async () => {
    await expect(createBooking({ ...input, end: '10:15' })).rejects.toMatchObject({
      violations: [{ code: 'TOO_SHORT', field: 'end' }],
    });
  });

  it.each([
    [400, 'VALIDATION'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'VALIDATION'],
    [500, 'SERVER_ERROR'],
    [503, 'SERVER_ERROR'],
  ])('uses status %i when the body has an unknown format', async (status, code) => {
    server.use(http.post(URL, () => HttpResponse.html('<h1>Error</h1>', { status })));
    await expect(createBooking(input)).rejects.toMatchObject({ code, violations: [] });

    server.use(http.post(URL, () => HttpResponse.json({ code: 'E_17' }, { status })));
    await expect(createBooking(input)).rejects.toMatchObject({ code });
  });
});

it('treats 404 for the list as a server error', async () => {
  server.use(http.get(URL, () => HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })));

  await expect(listBookings(TOMORROW)).rejects.toMatchObject({ code: 'SERVER_ERROR' });
});

describe('errors detected by the client', () => {
  it('reports a network failure', async () => {
    server.use(http.get(URL, () => HttpResponse.error()));
    await expect(listBookings(TOMORROW)).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it.each([
    ['HTML instead of JSON', () => HttpResponse.html('<!doctype html>')],
    ['an empty body', () => new HttpResponse(null, { status: 200 })],
    ['a wrong shape', () => HttpResponse.json({ items: [] })],
    ['a malformed time', () => HttpResponse.json([{ ...input, id: '1', start: '10.00' }])],
  ])('reports an invalid response: %s', async (_, respond) => {
    server.use(http.get(URL, respond));
    await expect(listBookings(TOMORROW)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});

describe('timeout', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ['loading', () => listBookings(TOMORROW)],
    ['loading that the caller can abort', () => listBookings(TOMORROW, new AbortController().signal)],
    ['creating', () => createBooking(input)],
    ['updating', () => updateBooking('seed_1_1', { title: 'x' })],
    ['deleting', () => deleteBooking('seed_1_1')],
  ])('%s fails as a network error after 15 seconds', async (_, send) => {
    server.use(http.all('*', () => new Promise<never>(() => undefined)));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const settled = vi.fn();
    const result = send().catch((error: unknown) => {
      settled();
      return error;
    });

    await vi.advanceTimersByTimeAsync(14_999);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toMatchObject({ code: 'NETWORK', timedOut: true });
  });

  it('covers a response body that never ends', async () => {
    // Replaces fetch itself: MSW cannot abort a half-sent response cleanly in Node.
    vi.spyOn(globalThis, 'fetch').mockImplementation((_, init) => {
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('['));
          init?.signal?.addEventListener('abort', () => controller.error(new Error('Aborted')));
        },
      });
      return Promise.resolve(new Response(body));
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const result = listBookings(TOMORROW).catch((error: unknown) => error);

    await vi.advanceTimersByTimeAsync(15_000);

    expect(await result).toMatchObject({ code: 'NETWORK', timedOut: true });
  });
});

it('passes on an abort instead of reporting an error', async () => {
  const controller = new AbortController();
  const result = listBookings(TOMORROW, controller.signal);
  controller.abort();

  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
});

it('sends requests to the origin from the environment variable', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://real.test/');
  vi.resetModules();
  server.use(http.get('https://real.test/api/bookings', () => HttpResponse.json([])));

  const fresh = await import('./bookings');

  await expect(fresh.listBookings(TOMORROW)).resolves.toEqual([]);
});
