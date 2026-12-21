import { render, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { App } from './App';
import { formatFullDate } from './booking/format';
import { createQueryClient } from './query-client';

/** Opens the app at the given URL query. Failed loads are retried without a pause. */
export function renderApp(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  const queryClient = createQueryClient();
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retryDelay: 0 } });
  render(<App queryClient={queryClient} />);
  return queryClient;
}

export const calendar = () => screen.getByRole('dialog', { name: 'Календарь' });
export const day = (date: string) =>
  within(calendar()).getByRole('button', { name: formatFullDate(date) });

/** Opens the calendar with its button and clicks a day of the month on screen. */
export async function pickDate(user: UserEvent, button: HTMLElement, date: string) {
  await user.click(button);
  await user.click(day(date));
}
