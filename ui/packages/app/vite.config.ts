import path from 'node:path';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { journeys } from './src/dev/journeys';

// tools/dev/compose.yaml sets ORCA_SOCKET to its throwaway orca; ORCA_URL
// picks a running orca instead. With neither, this is the local daemon.
const ORCA_URL = process.env['ORCA_URL'] ?? '';
const ORCA_SOCKET = process.env['ORCA_SOCKET'] ?? '';
const sandbox = { socketPath: ORCA_SOCKET, host: 'localhost', port: 80 };
const localOrca = ORCA_SOCKET === '' ? 'http://127.0.0.1:12000' : sandbox;
const orca = ORCA_URL === '' ? localOrca : ORCA_URL;

export default defineConfig({
  plugins: [journeys(path.resolve(import.meta.dirname, '../../../site-dist')), sveltekit()],
  server: {
    port: 12004,
    host: '127.0.0.1',
    // tools/dev/dev.sh runs this server and a throwaway orca in containers.
    // Outside them, this proxies to the local daemon, or to ORCA_URL. Cookies
    // ignore the port, so a session from the daemon's own port works here too.
    //
    // Matches DEV_UPSTREAM in src/main.rs. /storybook proxies to Storybook's
    // own dev server (`npm run storybook`) and /journeys serves the built docs
    // site; neither ships in a release binary.
    proxy: {
      '^/v1/': { target: orca, changeOrigin: false, ws: true },
      '/api': { target: orca, changeOrigin: false, ws: true },
      // orca's API reference page, linked from the journey docs nav.
      '^/docs(/|$)': { target: orca, changeOrigin: false },
      '^/storybook(/|$)': {
        target: 'http://127.0.0.1:6006',
        ws: true,
        rewrite: path => path.replace(/^\/storybook/, '') || '/',
      },
      '/vite-inject-mocker-entry.js': 'http://127.0.0.1:6006',
      '/@id/__x00__virtual:/@storybook/': 'http://127.0.0.1:6006',
    },
    // Pre-transform critical first-paint modules on dev server boot so the
    // browser doesn't pay per-module transform latency on a cold reload.
    // Keep this list TIGHT — every entry blocks dev server start.
    warmup: {
      clientFiles: [
        './src/routes/+layout.svelte',
        './src/routes/+layout.ts',
        './src/routes/+page.svelte',
        './src/routes/[resource]/+page.svelte',
        './src/lib/stores/session.svelte.ts',
        './src/lib/stores/theme.svelte.ts',
      ],
    },
    // The design system is a workspace sibling, not a prebuilt dependency, so
    // Vite must be allowed to read outside packages/app to serve its sources.
    fs: { allow: ['..'] },
  },
  optimizeDeps: {
    // The generated client is self-contained: openapi-ts emits its own fetch
    // client under src/lib/client/client + core, with no external imports.
    // An older config pre-bundled '@hey-api/client-fetch', which the
    // generator no longer emits and which is not installed — vite logged
    // "Failed to resolve dependency" on every dev start. `exclude` likewise
    // listed a '$lib/...' alias, which is not a package specifier and so never
    // did anything.
    //
    // @peacock/ui-kit is a workspace sibling consumed as source, so it must not
    // be pre-bundled or edits to it stop triggering HMR.
    exclude: ['@peacock/ui-kit'],
  },
  build: {
    rolldownOptions: {
      output: {
        // Rolldown's `codeSplitting.strategy: 'smart'` isn't in vite's
        // RollupOptions types yet (vite still ships rollup typings). Cast
        // through `unknown` rather than `any` so the escape is explicit
        // and contained to this single line.
        codeSplitting: { strategy: 'smart' } as unknown as boolean,
      },
    },
  },
});
