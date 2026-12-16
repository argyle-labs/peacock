import { client } from './client/client.gen';
import { guardRequest, maskResponse } from './privacy/privacy.svelte';

client.setConfig({
  baseUrl: '',
  credentials: 'include',
  throwOnError: true,
});

client.interceptors.request.use(request => {
  if (!request.headers.has('x-correlation-id')) {
    request.headers.set('x-correlation-id', crypto.randomUUID());
  }
  return request;
});

client.interceptors.request.use(guardRequest);
client.interceptors.response.use(maskResponse);
