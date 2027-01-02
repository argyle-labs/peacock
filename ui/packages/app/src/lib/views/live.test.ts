import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Row } from '@peacock/ui-kit';
import { client } from '$lib/client/client.gen';
import { blueNotebook, library, notebooks } from './fixture';
import ItemScreen from './ItemScreen.svelte';
import ListScreen from './ListScreen.svelte';
import { Live } from './live.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('./access', () => ({ allowed: (access: unknown) => access !== undefined }));
vi.mock('$lib/client/sdk.gen', () => ({}));
vi.mock('$lib/client/client.gen', () => ({ client: { get: vi.fn() } }));

const sockets: FakeSocket[] = [];
class FakeSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) {
    sockets.push(this);
  }
  close() {
    this.closed = true;
  }
  send(op: string, value?: Row) {
    this.onmessage?.({ data: JSON.stringify({ cursor: 1, op, value }) });
  }
}
const socket = () => {
  const last = sockets.at(-1);
  if (!last) throw new Error('nothing was opened');
  return last;
};
const openOnes = () => sockets.filter(one => !one.closed).length;

let hidden = false;
function setHidden(to: boolean) {
  hidden = to;
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.clearAllMocks();
  sockets.length = 0;
  hidden = false;
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the connection', () => {
  const watch = () => {
    vi.useFakeTimers();
    const watcher = { accept: vi.fn(() => true), reread: vi.fn(() => Promise.resolve()) };
    const live = new Live('/v1/notebooks', watcher);
    return { live, watcher, stop: live.start() };
  };

  it('is one, and closes when it is stopped', () => {
    const { stop } = watch();
    expect(sockets.map(one => one.url)).toEqual(['ws://localhost:3000/v1/notebooks?watch=true']);
    stop();
    expect(openOnes()).toBe(0);
    setHidden(false);
    expect(sockets).toHaveLength(1);
  });

  it('closes while the tab is hidden, then reads once and opens again', async () => {
    const { watcher } = watch();
    socket().onopen?.();
    setHidden(true);
    expect(openOnes()).toBe(0);
    setHidden(false);
    socket().onopen?.();
    socket().send('delete');
    await vi.advanceTimersByTimeAsync(5000);
    expect(openOnes()).toBe(1);
    expect(watcher.reread).toHaveBeenCalledTimes(1);
  });

  it('comes back more and more slowly, up to a limit, and says so meanwhile', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(1);
    const { live, watcher } = watch();
    for (const wait of [1000, 2000, 4000, 8000, 16_000, 30_000, 30_000]) {
      const tries = sockets.length;
      socket().onclose?.();
      expect(live.offline).toBe(true);
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(sockets).toHaveLength(tries);
      await vi.advanceTimersByTimeAsync(1);
      expect(sockets).toHaveLength(tries + 1);
    }
    socket().onopen?.();
    expect(live.offline).toBe(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(watcher.reread).toHaveBeenCalledTimes(1);
  });

  it('reads again for a change that came while it was reading', async () => {
    const { watcher } = watch();
    let finish: () => void = vi.fn();
    watcher.reread.mockImplementationOnce(() => new Promise(done => (finish = done)));
    socket().send('delete');
    await vi.advanceTimersByTimeAsync(300);
    socket().send('upsert', blueNotebook);
    expect(watcher.accept).not.toHaveBeenCalled();
    finish();
    await vi.advanceTimersByTimeAsync(300);
    expect(watcher.reread).toHaveBeenCalledTimes(2);
  });
});

const view = { ...notebooks, related: [], verbs: { ...notebooks.verbs, watch: { role: 'any' } } };
const red = { ...blueNotebook, id: 'n2', name: 'Red notebook' };

/** Answers every read with what `held` holds at the time. */
let held: unknown;
const answerWithHeld = () => {
  vi.mocked(client.get).mockImplementation(() =>
    Promise.resolve(
      held === undefined
        ? { error: {}, response: new Response(null, { status: 404 }) }
        : { data: held, response: new Response() },
    ),
  );
};
const reads = () => vi.mocked(client.get).mock.calls.length;
const names = () => screen.getAllByRole('rowheader').map(cell => cell.textContent.trim());

describe('a live list', () => {
  beforeEach(async () => {
    held = { items: [blueNotebook, red] };
    answerWithHeld();
    render(ListScreen, { document: library, view });
    await screen.findByText('Red notebook');
  });

  it('puts a changed row in its place without reading again, and announces it', async () => {
    const before = reads();
    socket().send('upsert', blueNotebook);
    socket().send('upsert', { ...blueNotebook, name: 'Teal notebook' });
    expect(await screen.findByText('Teal notebook changed')).toBeInTheDocument();
    expect(names()).toEqual(['Teal notebook', 'Red notebook']);
    expect(reads()).toBe(before);
  });

  it('shows rows that came and went, keeping the focus', async () => {
    screen.getByRole('link', { name: 'Red notebook' }).focus();
    const green = { ...red, id: 'n3', name: 'Green notebook' };
    held = { items: [green, red] };
    socket().send('delete');
    expect(
      await screen.findByText('Green notebook added, Blue notebook removed'),
    ).toBeInTheDocument();
    expect(names()).toEqual(['Green notebook', 'Red notebook']);
    expect(screen.getByRole('link', { name: 'Red notebook' })).toHaveFocus();
  });

  it('does not move rows the caller sorted, and offers the changes', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    await waitFor(() => {
      expect(client.get).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: { 'sort.key': 'name', 'sort.dir': 'asc' } }),
      );
    });
    held = { items: [red] };
    socket().send('delete');
    const show = await screen.findByRole('button', { name: 'Updated, show changes' });
    expect(names()).toEqual(['Blue notebook', 'Red notebook']);
    await userEvent.click(show);
    await waitFor(() => {
      expect(names()).toEqual(['Red notebook']);
    });
    expect(screen.queryByRole('button', { name: 'Updated, show changes' })).toBeNull();
    expect(client.get).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: { 'sort.key': 'name', 'sort.dir': 'asc' } }),
    );
  });

  it('does not move rows on a later page', async () => {
    held = { items: [blueNotebook, red], nextCursor: 'c1' };
    socket().send('resync');
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
    });
    held = { items: [red] };
    socket().send('delete');
    expect(await screen.findByRole('button', { name: 'Updated, show changes' })).toBeVisible();
    expect(names()).toEqual(['Blue notebook', 'Red notebook']);
  });
});

describe('a live item', () => {
  beforeEach(async () => {
    held = blueNotebook;
    answerWithHeld();
    render(ItemScreen, { document: library, view, id: 'n 1' });
    await screen.findByRole('heading', { level: 1, name: 'Blue notebook' });
  });

  it('follows its own changes and ignores those of others', async () => {
    const before = reads();
    socket().send('upsert', blueNotebook);
    socket().send('upsert', red);
    held = { ...blueNotebook, name: 'Teal notebook' };
    socket().send('upsert', held as Row);
    expect(await screen.findByRole('heading', { level: 1, name: 'Teal notebook' })).toBeVisible();
    expect(reads()).toBe(before + 1);
  });

  it('keeps what was typed when the record changes, until asked to reload', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.type(screen.getByLabelText(/^Name/), '!');
    held = { ...blueNotebook, name: 'Teal notebook' };
    socket().send('upsert', held as Row);
    expect(await screen.findByText('This changed while you had it open')).toBeVisible();
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Blue notebook!');
    await userEvent.click(screen.getByRole('button', { name: 'Discard my input and reload' }));
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Teal notebook');
    expect(screen.queryByText('This changed while you had it open')).toBeNull();
  });

  it('says when it was deleted, and keeps the page and an open form', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    held = undefined;
    socket().send('delete');
    expect(await screen.findByText('Blue notebook was deleted')).toBeVisible();
    expect(screen.getByText('This was deleted while you had it open')).toBeVisible();
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Blue notebook');
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });
});
