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
    ignores: ['packages/app/src/lib/client/**', 'packages/app/src/lib/stores/serverHealth.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'EventSource', 'WebSocket'].map(name => ({
          name,
          message: 'Fetch through the generated client so privacy mode masks the response.',
        })),
      ],
    },
  },
  storybook.configs['flat/recommended'],
);
