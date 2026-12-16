import { privacyFetch } from '$lib/privacy/privacy.svelte';
import { mount } from 'svelte';
import { client } from '$lib/client/client.gen';
import { provideDesign } from '$lib/design/source.svelte';
import { createMockFetch } from './api';
import { createMockDesign } from './state.svelte';
import RoleSwitch from './RoleSwitch.svelte';

const TICK_MS = 2000;

export function installMocks(): void {
  const mock = createMockDesign();
  const mockFetch = createMockFetch(mock.data, mock.actions);
  client.setConfig({ fetch: privacyFetch((input: RequestInfo | URL) => mockFetch(new Request(input))) });
  provideDesign(mock.data, mock.actions);
  setInterval(mock.tick, TICK_MS);
  mount(RoleSwitch, { target: document.body });
}
