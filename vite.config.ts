import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    restoreMocks: true,
    unstubEnvs: true,
    env: { VITE_API_BASE_URL: 'http://api.test', VITE_ENABLE_MOCKS: 'false' },
    projects: [
      {
        // No DOM needed, so these tests start quickly.
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: ['src/{domain,api,mocks}/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'app',
          environment: 'jsdom',
          // The first form test also loads the dialog, which is slow on a busy computer.
          testTimeout: 15_000,
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/{domain,api,mocks}/**/*.test.ts'],
          setupFiles: ['./src/test-setup.ts'],
        },
      },
    ],
  },
});
