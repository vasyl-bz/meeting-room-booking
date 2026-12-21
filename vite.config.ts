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
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/{domain,api,mocks}/**'],
          setupFiles: ['./src/test-setup.ts'],
        },
      },
    ],
  },
});
