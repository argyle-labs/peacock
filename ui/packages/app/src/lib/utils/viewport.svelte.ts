import { MediaQuery } from 'svelte/reactivity';

const phoneQuery = new MediaQuery('max-width: 767px', false);

export function isPhone(): boolean {
  return phoneQuery.current;
}
