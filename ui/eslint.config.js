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
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[property.name='randomUUID'], MemberExpression[property.value='randomUUID']",
          message: 'ids are UUIDv7 only; mint with uuidv7() from $lib/utils/uuidv7',
        },
      ],
    },
  },
  {
    files: ['**/src/lib/screens/**/*.svelte'],
    rules: { 'svelte/no-navigation-without-resolve': ['error', { ignoreLinks: true }] },
  },
  storybook.configs['flat/recommended'],
);
