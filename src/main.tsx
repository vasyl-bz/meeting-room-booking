import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { mocksEnabled } from './config';
import './index.css';
import { App } from './ui/App';
import { createQueryClient } from './ui/query-client';

const MOCK_START_TIMEOUT_MS = 5000;

/** Resolves even if the mock server fails or hangs, so that the app always opens. */
async function startMocks(): Promise<void> {
  try {
    const { startMockServer } = await import('./mocks/browser');
    await Promise.race([
      startMockServer(),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Timed out')), MOCK_START_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error('The mock server did not start, requests will fail.', error);
  }
}

if (mocksEnabled) {
  await startMocks();
}

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

const queryClient = createQueryClient();

createRoot(container).render(
  <StrictMode>
    <App queryClient={queryClient} />
  </StrictMode>,
);
