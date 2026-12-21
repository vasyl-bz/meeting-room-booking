import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import indexHtml from '../../../index.html?raw';
import { ThemeButton } from './ThemeButton';

const root = document.documentElement;
let system: EventTarget & { matches: boolean };

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
  system = Object.assign(new EventTarget(), { matches: false });
  vi.spyOn(window, 'matchMedia').mockImplementation(() => system as MediaQueryList);
});

const themeButton = () => screen.getByRole('button');
/** The button names the theme it turns on, so the current one is the opposite. */
const expectTheme = (theme: 'light' | 'dark') =>
  expect(themeButton()).toHaveAccessibleName(
    theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему',
  );

function changeSystemTheme(dark: boolean) {
  system.matches = dark;
  act(() => {
    system.dispatchEvent(new Event('change'));
  });
}

/** A new page: the script of index.html runs first, then the app starts. */
function reload() {
  cleanup();
  delete root.dataset.theme;
  const script = new DOMParser()
    .parseFromString(indexHtml, 'text/html')
    .querySelector('head script:not([src])');
  new Function(script?.textContent ?? '')();
  const themeBeforeRender = root.dataset.theme;
  render(<ThemeButton />);
  return themeBeforeRender;
}

it('follows the system until the user chooses', () => {
  render(<ThemeButton />);
  expectTheme('light');

  changeSystemTheme(true);
  expectTheme('dark');
  expect(root).not.toHaveAttribute('data-theme');
  expect(localStorage).toHaveLength(0);
});

it('changes the theme and ignores the system from then on', async () => {
  render(<ThemeButton />);
  await userEvent.click(themeButton());
  expectTheme('dark');
  expect(root).toHaveAttribute('data-theme', 'dark');

  await userEvent.click(themeButton());
  expect(root).toHaveAttribute('data-theme', 'light');
  changeSystemTheme(true);
  expectTheme('light');
});

it('remembers the choice and applies it before the app starts', async () => {
  render(<ThemeButton />);
  await userEvent.click(themeButton());

  expect(reload()).toBe('dark');
  expectTheme('dark');
});

it('ignores a damaged saved value', () => {
  localStorage.setItem('meeting-room-booking:theme', 'purple');
  expect(reload()).toBeUndefined();
  expectTheme('light');
});

it('still works when the browser blocks site data', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  render(<ThemeButton />);
  await userEvent.click(themeButton());
  expectTheme('dark');
});
