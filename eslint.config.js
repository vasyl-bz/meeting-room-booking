import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const TESTS = ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts'];

/** Builds a rule entry that rejects import paths matching any of the patterns. */
const forbidImports = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

const noMocks = {
  regex: '(^|/)mocks(/|$)',
  message: 'Only main.tsx may load the mock server, through a dynamic import.',
};
const noUi = {
  regex: '(^|/)ui(/|$)',
  message: 'Lower layers must not depend on the UI.',
};
const noReact = {
  regex: '^(react|react-dom|@tanstack/react-query)(/|$)',
  message: 'The API layer must not depend on React.',
};
const noConfig = {
  regex: '(^|/)config$',
  message: 'Only the API layer and main.tsx may read the configuration.',
};

export default defineConfig([
  globalIgnores(['dist', 'public/mockServiceWorker.js']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { process: 'readonly' } },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Only src/api/client.ts may call fetch.' },
      ],
      // no-restricted-imports does not see dynamic imports, so ban them separately.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression',
          message: 'Dynamic imports are allowed only in main.tsx.',
        },
      ],
    },
  },

  // Layer boundaries. Tests are exempt because they need test tools and the mock server.
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    ignores: TESTS,
    rules: forbidImports({
      regex: '^(?!\\./)',
      message: 'The domain layer may import only its own files.',
    }),
  },
  {
    files: ['src/api/**/*.{ts,tsx}'],
    ignores: TESTS,
    rules: forbidImports(noMocks, noUi, noReact),
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    ignores: TESTS,
    rules: forbidImports(noMocks, noConfig, {
      regex: '(^|/)api(/(?!errors$)|$)',
      message: 'Components use the hooks in ui/booking/queries.ts, not the API directly.',
    }),
  },
  {
    files: ['src/ui/booking/queries.ts'],
    rules: forbidImports(noMocks, noConfig),
  },
  {
    files: ['src/mocks/**/*.{ts,tsx}'],
    ignores: TESTS,
    rules: forbidImports(noUi, noConfig, {
      regex: '(^|/)api(/(?!contract$)|$)',
      message: 'The mock server may share only the API contract.',
    }),
  },
  {
    // The demo panel looks like the app, so it may use the shared elements and nothing else.
    files: ['src/mocks/DemoPanel.tsx'],
    rules: forbidImports(noConfig, {
      regex: '(^|/)(api|ui/(?!shared/)|ui$)',
      message: 'The demo panel may use only the mock server and ui/shared.',
    }),
  },
  {
    files: ['src/main.tsx'],
    rules: { ...forbidImports(noMocks), 'no-restricted-syntax': 'off' },
  },
  {
    files: TESTS,
    rules: { 'no-restricted-globals': 'off', 'no-restricted-syntax': 'off' },
  },
  {
    files: ['src/api/client.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
]);
