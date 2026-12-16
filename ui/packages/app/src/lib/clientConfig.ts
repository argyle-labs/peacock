import { client } from './client/client.gen';
import { guardRequest, privacyFetch } from './privacy/privacy.svelte';

client.setConfig({
  baseUrl: '',
  credentials: 'include',
  throwOnError: true,
  fetch: privacyFetch((input, init) => fetch(input, init)),
});

client.interceptors.request.use(request => {
  if (!request.headers.has('x-correlation-id')) {
    request.headers.set('x-correlation-id', crypto.randomUUID());
  }
  return request;
});

client.interceptors.request.use(guardRequest);

function mocksOptedOut(): boolean {
  try {
    return localStorage.getItem('peacock-mocks') === 'off';
  } catch {
    return false;
  }
}

export const mocksActive = __PEACOCK_MOCKS__ && !mocksOptedOut();

if (mocksActive) {
  const { installMocks } = await import('./mocks/install');
  installMocks();
}
