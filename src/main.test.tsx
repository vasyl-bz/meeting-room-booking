import { cleanup, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ loaded: vi.fn(), start: vi.fn() }));

vi.mock('./mocks/browser', () => {
  mocks.loaded();
  return { startMockServer: mocks.start };
});

vi.mock('./mocks/DemoPanel', () => {
  mocks.loaded();
  return { DemoPanel: () => <aside /> };
});

vi.mock('./ui/App', () => ({ App: () => <main /> }));

beforeEach(() => {
  vi.resetModules();
  mocks.loaded.mockReset();
  mocks.start.mockReset().mockResolvedValue({ store: {}, failures: {} });
  document.body.innerHTML = '<div id="root"></div>';
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

const openApp = () => act(() => import('./main'));
const expectAppOpen = () => waitFor(() => expect(screen.getByRole('main')).toBeInTheDocument());

it('does not load any mock code when a real API is used', async () => {
  vi.stubEnv('VITE_ENABLE_MOCKS', 'false');
  await openApp();

  await expectAppOpen();
  expect(mocks.loaded).not.toHaveBeenCalled();
  expect(screen.queryByRole('complementary')).toBeNull();
});

it('starts the mock server with its demo panel when it is enabled', async () => {
  vi.stubEnv('VITE_ENABLE_MOCKS', 'true');
  await openApp();

  await expectAppOpen();
  expect(mocks.start).toHaveBeenCalledOnce();
  expect(screen.getByRole('complementary')).toBeInTheDocument();
});

it('opens without the panel if the service worker fails to start', async () => {
  vi.stubEnv('VITE_ENABLE_MOCKS', 'true');
  const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mocks.start.mockRejectedValue(new Error('Service workers are blocked'));
  await openApp();

  await expectAppOpen();
  expect(logged).toHaveBeenCalled();
  expect(screen.queryByRole('complementary')).toBeNull();
});

it('opens even if the service worker never responds', async () => {
  vi.stubEnv('VITE_ENABLE_MOCKS', 'true');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  mocks.start.mockReturnValue(new Promise(() => undefined));

  const opened = openApp();
  await vi.waitFor(() => expect(mocks.start).toHaveBeenCalled());
  await vi.advanceTimersByTimeAsync(5000);
  await opened;
  vi.useRealTimers();

  await expectAppOpen();
});
