import { defineConfig } from '@hey-api/openapi-ts';

// Generates the typed REST client the SvelteKit UI uses to talk
// to orca's REST API.
//
// Input is the COMMITTED ./openapi.json, not a live daemon. Refresh it with
// `npm run gen:spec` (wraps `orca openapi emit`, which needs no server boot;
// ORCA_SPEC_FILE reads a spec file instead); `npm run gen:client` regenerates
// from whatever spec is committed and works offline. `npm run gen` does both.
//
// Both ./openapi.json and ./src/lib/client are committed. CI's check-ui job
// replaces openapi.json with the spec of orca's latest Gitea release
// (prereleases included), re-runs `gen:client`, and fails on any diff to
// either: the build goes red when the committed spec or client is behind
// released orca. It does not compare against unreleased orca main. Never
// hand-edit anything under src/lib/client.
export default defineConfig({
  input: './openapi.json',
  output: {
    path: './src/lib/client',
    postProcess: ['prettier'],
  },
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', '@hey-api/sdk'],
});
