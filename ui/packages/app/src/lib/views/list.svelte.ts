import type { Row, SortOrder } from '@peacock/ui-kit';
import type { Finding } from '$lib/client/types.gen';
import { read, type Answer } from './read';

interface Page {
  items: Row[];
  nextCursor?: string | null;
  findings?: Finding[];
}

/** One list: its search, order and place in the pages, and the rows they give. */
export class ResourceList {
  search = $state('');
  sort = $state.raw<SortOrder | null>(null);
  busy = $state(false);
  answer = $state.raw<Answer<Page> | null>(null);

  readonly #path: string;
  readonly #id: string | undefined;
  /** The cursors of the pages already passed; the first page has none. */
  #passed = $state.raw<(string | undefined)[]>([]);
  #cursor: string | undefined;
  #latest = 0;

  /** `id` fills the `{id}` of a list that belongs to one item. */
  constructor(path: string, id?: string) {
    this.#path = path;
    this.#id = id;
  }

  get hasPrevious(): boolean {
    return this.#passed.length > 0;
  }

  get hasNext(): boolean {
    return this.#nextCursor !== undefined;
  }

  get #nextCursor(): string | undefined {
    return this.answer?.kind === 'ok' ? (this.answer.data.nextCursor ?? undefined) : undefined;
  }

  async reload(): Promise<void> {
    const load = ++this.#latest;
    this.busy = true;
    const answer = await read<Page>(this.#path, {
      query: this.#query(),
      ...(this.#id !== undefined && { path: { id: this.#id } }),
    });
    if (load !== this.#latest) return;
    this.answer = answer;
    this.busy = false;
  }

  searchFor(text: string): Promise<void> {
    this.search = text;
    return this.#restart();
  }

  sortBy(key: string): Promise<void> {
    const reversed = this.sort?.key === key && this.sort.dir === 'asc';
    this.sort = { key, dir: reversed ? 'desc' : 'asc' };
    return this.#restart();
  }

  next(): Promise<void> {
    this.#passed = [...this.#passed, this.#cursor];
    this.#cursor = this.#nextCursor;
    return this.reload();
  }

  previous(): Promise<void> {
    this.#cursor = this.#passed.at(-1);
    this.#passed = this.#passed.slice(0, -1);
    return this.reload();
  }

  #restart(): Promise<void> {
    this.#cursor = undefined;
    this.#passed = [];
    return this.reload();
  }

  #query(): Record<string, string> {
    return {
      ...(this.search && { q: this.search }),
      ...(this.sort && { 'sort.key': this.sort.key, 'sort.dir': this.sort.dir }),
      ...(this.#cursor && { cursor: this.#cursor }),
    };
  }
}
