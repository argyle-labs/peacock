import type { Row } from '@peacock/ui-kit';

/** One frame of orca's watch stream. A `delete` does not say which row, and a
 * `resync` means frames were missed. */
interface Change {
  op: 'upsert' | 'delete' | 'leave' | 'resync';
  value?: Row | null;
}

const GATHER_MS = 300;
const FIRST_RETRY_MS = 1000;
const LAST_RETRY_MS = 30_000;

interface Watcher {
  /** Takes a row orca sent; false when only a new read can tell what it means. */
  accept: (row: Row) => boolean;
  /** Reads what is shown again, without disturbing it. */
  reread: () => Promise<void>;
}

/** Keeps one view up to date over one connection, held only while the tab is visible. */
export class Live {
  offline = $state(false);

  readonly #path: string;
  readonly #watcher: Watcher;
  #socket: WebSocket | undefined;
  #retry: ReturnType<typeof setTimeout> | undefined;
  #gathering: ReturnType<typeof setTimeout> | undefined;
  #failures = 0;
  /** Changes may have gone by with no connection to see them. */
  #missed = false;
  #reading = false;
  #again = false;

  constructor(path: string, watcher: Watcher) {
    this.#path = path;
    this.#watcher = watcher;
  }

  /** Starts watching; what it returns stops it. */
  start(): () => void {
    const follow = () => {
      if (document.hidden) this.#close();
      else this.#open();
    };
    document.addEventListener('visibilitychange', follow);
    follow();
    return () => {
      document.removeEventListener('visibilitychange', follow);
      this.#close();
    };
  }

  #open() {
    if (this.#socket) return;
    const url = `${location.origin.replace(/^http/, 'ws')}${this.#path}?watch=true`;
    const socket = new WebSocket(url);
    this.#socket = socket;
    socket.onopen = () => {
      this.#failures = 0;
      this.offline = false;
      if (this.#missed) this.#reread();
      this.#missed = false;
    };
    socket.onmessage = ({ data }: MessageEvent<string>) => {
      const { op, value } = JSON.parse(data) as Change;
      const settled = op === 'upsert' && value && !this.#reading && this.#watcher.accept(value);
      if (!settled) this.#reread();
    };
    socket.onclose = () => {
      this.#socket = undefined;
      this.#missed = true;
      this.offline = true;
      this.#retry = setTimeout(() => {
        this.#open();
      }, this.#backoff());
    };
  }

  #close() {
    this.#missed = true;
    clearTimeout(this.#retry);
    clearTimeout(this.#gathering);
    this.#gathering = undefined;
    if (!this.#socket) return;
    this.#socket.onopen = this.#socket.onmessage = this.#socket.onclose = null;
    this.#socket.close();
    this.#socket = undefined;
  }

  /** Doubles up to the cap, with jitter so that clients do not return all at once. */
  #backoff(): number {
    const delay = Math.min(FIRST_RETRY_MS * 2 ** this.#failures, LAST_RETRY_MS);
    this.#failures += 1;
    return delay * (0.5 + Math.random() / 2);
  }

  /** Reads once for all the frames that arrive together. */
  #reread() {
    if (this.#reading) {
      this.#again = true;
      return;
    }
    this.#gathering ??= setTimeout(() => {
      this.#gathering = undefined;
      void this.#read();
    }, GATHER_MS);
  }

  async #read() {
    this.#reading = true;
    await this.#watcher.reread();
    this.#reading = false;
    if (this.#again && this.#socket) this.#reread();
    this.#again = false;
  }
}
