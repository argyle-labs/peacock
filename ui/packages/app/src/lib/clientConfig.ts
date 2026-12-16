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

if (__PEACOCK_MOCKS__) {
  const { installMocks } = await import('./mocks/install');
  installMocks();
}
