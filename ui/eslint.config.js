import { defineConfig } from 'eslint/config';
import { argyleConfig } from '@argyle-labs/eslint-config';
import storybook from 'eslint-plugin-storybook';

export default defineConfig(
  argyleConfig({
    tsconfigRootDir: import.meta.dirname,
    ignores: [
      'storybook-dist/**',
      '**/playwright-report/**',
      '**/storybook-static/**',
      'packages/app/src/lib/client/**',
      'packages/app/openapi.json',
    ],
  }),
  {
    files: ['**/src/lib/screens/**/*.svelte'],
    rules: { 'svelte/no-navigation-without-resolve': ['error', { ignoreLinks: true }] },
  },
  {
    files: ['packages/app/src/**/*.{ts,svelte}'],
    ignores: ['packages/app/src/lib/client/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'EventSource', 'WebSocket', 'XMLHttpRequest'].map(name => ({
          name,
          message: 'Fetch through the generated client so privacy mode masks the response.',
        })),
      ],
      'no-restricted-properties': [
        'error',
        ...['window', 'globalThis', 'self'].flatMap(object =>
          ['fetch', 'EventSource', 'WebSocket', 'XMLHttpRequest'].map(property => ({
            object,
            property,
            message: 'Fetch through the generated client so privacy mode masks the response.',
          })),
        ),
        {
          object: 'navigator',
          property: 'sendBeacon',
          message: 'Send through the generated client so privacy mode can refuse it.',
        },
        {
          object: 'client',
          property: 'sse',
          message: 'client.sse bypasses the response interceptors, so privacy mode cannot mask it.',
        },
      ],
    },
  },
  storybook.configs['flat/recommended'],
);
