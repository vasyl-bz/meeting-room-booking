import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { mocksEnabled } from './config';
import './index.css';
import { App } from './ui/App';
import { createQueryClient } from './ui/query-client';

const MOCK_START_TIMEOUT_MS = 5000;

const queryClient = createQueryClient();

/**
 * Starts the mock server and returns its demo panel. Resolves even if the server fails
 * or hangs, so that the app always opens. The panel would be useless then.
 */
async function startMocks(): Promise<ReactNode> {
  try {
    const [{ startMockServer }, { DemoPanel }] = await Promise.all([
      import('./mocks/browser'),
      import('./mocks/DemoPanel'),
    ]);
    const { store, failures } = await Promise.race([
      startMockServer(),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Timed out')), MOCK_START_TIMEOUT_MS);
      }),
    ]);
    return (
      <DemoPanel
        store={store}
        failures={failures}
        onReload={() => void queryClient.resetQueries()}
      />
    );
  } catch (error) {
    console.error('The mock server did not start, requests will fail.', error);
    return undefined;
  }
}

const demoPanel = mocksEnabled ? await startMocks() : undefined;

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

createRoot(container).render(
  <StrictMode>
    <App queryClient={queryClient} />
    {demoPanel}
  </StrictMode>,
);
