import type { Row, SortOrder } from '@peacock/ui-kit';
import type { Finding } from '$lib/client/types.gen';
import type { ResourceView } from './document';
import { newsOf, sameRow, type News } from './news';
import { read, type Answer } from './read';
import { idOf } from './value';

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
  /** There are changes that showing would move the rows around. */
  updated = $state(false);
  news = $state.raw<News | null>(null);

  readonly #view: ResourceView;
  readonly #path: string;
  readonly #id: string | undefined;
  /** The cursors of the pages already passed; the first page has none. */
  #passed = $state.raw<(string | undefined)[]>([]);
  #cursor: string | undefined;
  #latest = 0;

  /** `path` and its `{id}` are for a list that belongs to one item. */
  constructor(view: ResourceView, path = view.path, id?: string) {
    this.#view = view;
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
    const answer = await this.#read();
    if (load !== this.#latest) return;
    this.answer = answer;
    this.updated = false;
    this.busy = false;
  }

  /** Puts a changed row where it was. Only a list in orca's own order can take
   * one; elsewhere the change may move the row or remove it. */
  accept(row: Row): boolean {
    if (this.answer?.kind !== 'ok' || this.busy || !this.#inOrder) return false;
    const { items } = this.answer.data;
    const at = items.findIndex(item => idOf(this.#view, item) === idOf(this.#view, row));
    if (at < 0) return false;
    if (!sameRow(items[at], row)) this.#show({ ...this.answer.data, items: items.with(at, row) });
    return true;
  }

  /** Reads the same page again, and shows it unless that would move rows the
   * caller has searched, sorted or paged to. */
  async reread(): Promise<void> {
    if (this.updated) return;
    const load = this.#latest;
    const answer = await this.#read();
    if (load !== this.#latest) return;
    if (answer.kind !== 'ok' || this.answer?.kind !== 'ok') {
      if (answer.kind === 'failed') this.updated = true;
      else this.answer = answer;
      return;
    }
    const ids = (page: Page) => page.items.map(row => idOf(this.#view, row));
    if (this.#inOrder || sameRow(ids(answer.data), ids(this.answer.data))) this.#show(answer.data);
    else this.updated = true;
  }

  #show(page: Page) {
    const before = this.answer?.kind === 'ok' ? this.answer.data.items : [];
    this.answer = { kind: 'ok', data: page };
    this.news = newsOf(this.#view, before, page.items) ?? this.news;
  }

  #read(): Promise<Answer<Page>> {
    return read<Page>(this.#path, {
      query: this.#query(),
      ...(this.#id !== undefined && { path: { id: this.#id } }),
    });
  }

  get #inOrder(): boolean {
    return !this.search && !this.sort && !this.hasPrevious;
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
