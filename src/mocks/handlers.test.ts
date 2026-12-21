import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Booking } from '../domain/booking';
import { createTestServer } from './test-server';

// Raw HTTP on purpose: the contract is checked without the app's own client.
const URL = 'http://api.test/api/bookings';
const NOW = new Date(2026, 2, 10, 12, 0);
const TOMORROW = '2026-03-11';
const EMPTY_DAY = '2026-03-12';

const OWN = 'seed_1_1'; // tomorrow 09:00-10:00
const OWN_NEXT = 'seed_1_3'; // tomorrow 11:45-12:30
const FOREIGN = 'seed_1_2'; // tomorrow 10:00-11:30
const OWN_FINISHED = 'seed_0_1'; // today 09:30-10:30

const { server, store, failures, setNow } = createTestServer(NOW);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  setNow(NOW);
  store.reset();
  failures.reset();
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

async function send(method: string, path = '', body?: unknown) {
  const response = await fetch(`${URL}${path}`, {
    method,
    ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, body: text ? (JSON.parse(text) as unknown) : undefined };
}

const create = (start: string, end: string, date = EMPTY_DAY) => send('POST', '', { date, start, end });

describe('GET', () => {
  it('returns the bookings of one day in time order', async () => {
    const { status, body } = await send('GET', `?date=${TOMORROW}`);

    expect(status).toBe(200);
    expect((body as Booking[]).map(({ start }) => start)).toEqual([
      '09:00', '10:00', '11:45', '14:00', '16:30',
    ]);
  });

  it('returns an empty list for a day without bookings', async () => {
    expect(await send('GET', `?date=${EMPTY_DAY}`)).toEqual({ status: 200, body: [] });
  });

  it.each(['', '?date=2026-02-30'])('returns 422 for query "%s"', async (query) => {
    expect((await send('GET', query)).status).toBe(422);
  });
});

describe('GET with a range', () => {
  const load = async (from: string, to: string) => {
    const { status, body } = await send('GET', `?from=${from}&to=${to}`);
    return { status, ids: (body as Booking[]).map(({ id }) => id) };
  };

  it('includes both ends and nothing outside them', async () => {
    const add = (id: string, date: string) =>
      store.add({ id, date, start: '10:00', end: '11:00' });
    add('after', '2026-04-13');
    add('last', '2026-04-12');
    add('first', '2026-04-06');
    add('before', '2026-04-05');

    expect(await load('2026-04-06', '2026-04-12')).toEqual({ status: 200, ids: ['first', 'last'] });
    expect(await load('2026-04-06', '2026-04-06')).toEqual({ status: 200, ids: ['first'] });
  });

  it('sorts by date and then by time', async () => {
    store.add({ id: 'early', date: TOMORROW, start: '12:30', end: '13:00' });

    const { ids } = await load('2026-03-10', TOMORROW);
    expect(ids).toEqual([
      'seed_0_1', 'seed_0_2', 'seed_0_3', 'seed_0_4', 'seed_0_5',
      'seed_1_1', 'seed_1_2', 'seed_1_3', 'early', 'seed_1_4', 'seed_1_5',
    ]);
  });

  it('works across the new year', async () => {
    store.add({ id: 'new', date: '2027-01-01', start: '10:00', end: '11:00' });
    expect(await load('2026-12-28', '2027-01-03')).toEqual({ status: 200, ids: ['new'] });
  });

  it.each([
    ['no end', '?from=2026-03-09'],
    ['no start', '?to=2026-03-15'],
    ['an impossible date', '?from=2026-02-30&to=2026-03-15'],
    ['a malformed date', '?from=2026-03-09&to=15.03.2026'],
    ['the end before the start', '?from=2026-03-15&to=2026-03-09'],
    ['a day and a range together', '?date=2026-03-09&from=2026-03-09&to=2026-03-15'],
  ])('returns 422 for %s', async (_, query) => {
    expect(await send('GET', query)).toMatchObject({ status: 422, body: { code: 'VALIDATION' } });
  });
});

describe('POST', () => {
  it('returns 201 with an editable booking and stores it', async () => {
    const { status, body } = await send('POST', '', {
      date: EMPTY_DAY,
      start: '10:00',
      end: '11:00',
      title: '  Созвон  ',
      canEdit: false,
    });

    const expected = { date: EMPTY_DAY, start: '10:00', end: '11:00', title: 'Созвон', canEdit: true };
    expect(status).toBe(201);
    expect(body).toEqual({ id: expect.any(String) as string, ...expected });
    expect((await send('GET', `?date=${EMPTY_DAY}`)).body).toEqual([body]);
  });

  it('accepts touching bookings on both sides', async () => {
    expect((await create('11:00', '12:00')).status).toBe(201);
    expect((await create('10:00', '11:00')).status).toBe(201);
    expect((await create('12:00', '13:00')).status).toBe(201);
  });

  it('returns 409 for an overlap', async () => {
    await create('11:00', '12:00');

    expect(await create('11:59', '13:00')).toEqual({
      status: 409,
      body: { code: 'CONFLICT', message: 'Time is already taken' },
    });
  });

  it('returns 422 with the broken rules, even if the time is also taken', async () => {
    const { status, body } = await create('08:30', '09:30', TOMORROW);

    expect(status).toBe(422);
    expect(body).toMatchObject({
      code: 'VALIDATION',
      violations: [{ code: 'BEFORE_OPENING', field: 'start' }],
    });
  });

  it('uses its own clock for past times', async () => {
    setNow(new Date(2026, 2, 12, 10, 1));

    expect((await create('10:00', '11:00')).body).toMatchObject({
      violations: [{ code: 'START_IN_PAST', field: 'start' }],
    });
  });

  it.each([
    ['malformed JSON', '{'],
    ['a missing field', { date: EMPTY_DAY, start: '10:00' }],
    ['a malformed time', { date: EMPTY_DAY, start: '9:00', end: '10:00' }],
  ])('returns 422 for %s', async (_, body) => {
    expect((await send('POST', '', body)).status).toBe(422);
  });
});

describe('PATCH', () => {
  it('does not conflict with the booking itself', async () => {
    const { status, body } = await send('PATCH', `/${OWN}`, { start: '09:15' });

    expect(status).toBe(200);
    expect(body).toMatchObject({ id: OWN, start: '09:15', end: '10:00' });
  });

  it('returns 409 for a conflict with a neighbour and keeps the booking', async () => {
    expect((await send('PATCH', `/${OWN}`, { end: '10:15' })).status).toBe(409);
    expect(store.find(OWN)?.end).toBe('10:00');
  });

  it('moves a booking to another day', async () => {
    expect((await send('PATCH', `/${OWN}`, { date: EMPTY_DAY })).status).toBe(200);
    expect(store.find(OWN)?.date).toBe(EMPTY_DAY);
  });

  it('removes the title when it is empty and keeps it when it is absent', async () => {
    expect((await send('PATCH', `/${OWN}`, { end: '09:45' })).body).toHaveProperty('title');
    expect((await send('PATCH', `/${OWN}`, { title: ' ' })).body).not.toHaveProperty('title');
  });

});

describe('DELETE', () => {
  it('returns 204 and removes the booking', async () => {
    expect(await send('DELETE', `/${OWN}`)).toEqual({ status: 204, body: undefined });
    expect((await send('DELETE', `/${OWN}`)).status).toBe(404);
  });
});

describe('bookings that have started', () => {
  const move = { date: EMPTY_DAY, start: '15:00', end: '16:00' };

  it.each([
    ['finished', OWN_FINISHED, NOW],
    ['in progress', 'seed_0_3', new Date(2026, 2, 10, 13, 1)],
  ])('PATCH and DELETE return ALREADY_STARTED for one %s', async (_, id, now) => {
    setNow(now);
    const before = store.find(id);

    for (const result of [await send('PATCH', `/${id}`, move), await send('DELETE', `/${id}`)]) {
      expect(result).toMatchObject({ status: 422, body: { code: 'ALREADY_STARTED' } });
    }
    expect(store.find(id)).toEqual(before);
  });

  it('a booking can still be deleted during its first minute', async () => {
    setNow(new Date(2026, 2, 10, 13, 0, 59));

    expect((await send('DELETE', '/seed_0_3')).status).toBe(204);
  });
});

describe('order of checks', () => {
  const invalidBody = { start: '08:00' };

  it('404 comes before 422', async () => {
    expect((await send('PATCH', '/missing', invalidBody)).status).toBe(404);
  });

  it('403 comes before 422, and the booking stays unchanged', async () => {
    expect((await send('PATCH', `/${FOREIGN}`, invalidBody)).status).toBe(403);
    expect((await send('DELETE', `/${FOREIGN}`)).status).toBe(403);
    expect(store.find(FOREIGN)?.start).toBe('10:00');
  });
});

describe('failure switches', () => {
  it('loading error lasts until it is turned off', async () => {
    failures.set({ loadingError: true });
    expect((await send('GET', `?date=${TOMORROW}`)).status).toBe(500);
    expect((await send('GET', `?date=${TOMORROW}`)).status).toBe(500);

    failures.set({ loadingError: false });
    expect((await send('GET', `?date=${TOMORROW}`)).status).toBe(200);
  });

  it('conflict adds a booking of another user and works once', async () => {
    failures.set({ conflictOnNextSave: true });

    expect((await create('10:00', '11:00')).status).toBe(409);
    expect((await send('GET', `?date=${EMPTY_DAY}`)).body).toMatchObject([
      { start: '10:00', end: '11:00', canEdit: false },
    ]);
    expect((await create('11:00', '12:00')).status).toBe(201);
  });

  it('conflict never overlaps the booking being edited', async () => {
    failures.set({ conflictOnNextSave: true });

    // Own booking 11:45-12:30 grows to 13:00; only 12:30-13:00 can be taken.
    expect((await send('PATCH', `/${OWN_NEXT}`, { end: '13:00' })).status).toBe(409);
    expect(store.all()).toContainEqual(
      expect.objectContaining({ date: TOMORROW, start: '12:30', end: '13:00', canEdit: false }),
    );
  });

  it('conflict waits when no time can be taken', async () => {
    failures.set({ conflictOnNextSave: true });

    expect((await send('PATCH', `/${OWN}`, { title: 'Новое название' })).status).toBe(200);
    expect(failures.get().conflictOnNextSave).toBe(true);
  });
});
