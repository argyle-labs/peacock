import { defineConfig } from '@hey-api/openapi-ts';

// Generates the typed REST client from orca's spec, fetched to ./openapi.json
// by `npm run gen:spec`. Neither file is committed.
export default defineConfig({
  input: './openapi.json',
  output: {
    path: './src/lib/client',
    postProcess: ['prettier'],
  },
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', '@hey-api/sdk'],
});
