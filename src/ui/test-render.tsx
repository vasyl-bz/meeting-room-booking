import { render } from '@testing-library/react';
import { App } from './App';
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
