import { sessionSnapshot } from '$lib/stores/session.svelte';
import { errorMessage } from '$lib/utils/error';
import { canRun, type Catalog, type Verb } from './catalog';
import { loadCatalog } from './spec';

export class CatalogState {
  catalog = $state<Catalog | null>(null);
  error = $state<string | null>(null);

  readonly role = $derived.by(() => {
    const session = sessionSnapshot();
    return session.kind === 'signed-in' ? session.user.role : '';
  });

  readonly runnable = $derived<Verb[]>(
    this.catalog ? this.catalog.verbs.filter(v => canRun(v, this.role)) : [],
  );

  load(): void {
    loadCatalog()
      .then(c => (this.catalog = c))
      .catch((e: unknown) => (this.error = errorMessage(e)));
  }
}
