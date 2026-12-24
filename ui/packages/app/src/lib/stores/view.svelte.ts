import { untrack } from 'svelte';
import { ApiError, call, messageOf, type Verb, type Verbs } from '$lib/proposed/client';

export interface ViewError {
  message: string;
  forbidden: boolean;
}

export interface View<V extends Verb> {
  readonly data: Verbs[V][1] | null;
  readonly error: ViewError | null;
  reload: () => Promise<void>;
}

export function useView<V extends Verb>(verb: V, args: () => Verbs[V][0]): View<V> {
  let data = $state<Verbs[V][1] | null>(null);
  let error = $state<ViewError | null>(null);
  let latest = 0;

  async function load(input: Verbs[V][0]) {
    latest += 1;
    const mine = latest;
    try {
      const out = await call(verb, input);
      if (mine !== latest) return;
      data = out;
      error = null;
    } catch (e) {
      if (mine === latest)
        error = {
          message: messageOf(e),
          forbidden: e instanceof ApiError && e.kind === 'forbidden',
        };
    }
  }

  $effect(() => {
    const input = args();
    untrack(() => {
      void load(input);
    });
  });

  return {
    get data() {
      return data;
    },
    get error() {
      return error;
    },
    reload: () => load(untrack(args)),
  };
}
