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
    // These take finished hrefs as props; the route that builds one calls resolve().
    files: ['**/src/lib/screens/**/*.svelte', '**/ui-kit/src/primitives/*.svelte'],
    rules: { 'svelte/no-navigation-without-resolve': ['error', { ignoreLinks: true }] },
  },
  storybook.configs['flat/recommended'],
);
