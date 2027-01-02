import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from '$app/state';
import { goto } from '$app/navigation';
import { client } from '$lib/client/client.gen';
import { closeCommandPalette, openCommandPalette } from '$lib/stores/commandPalette.svelte';
import CommandPalette from '$lib/components/CommandPalette.svelte';
import Home from '../../routes/+page.svelte';
import ResourcePage from '../../routes/[resource]/+page.svelte';
import ItemPage from '../../routes/[resource]/[id]/+page.svelte';
import { blueNotebook, library } from './fixture';
import { forgetViews, loadViews } from './store.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));
vi.mock('./access', () => ({ allowed: () => true }));
vi.mock('$lib/client/sdk.gen', () => ({ sessionsGet: vi.fn(() => Promise.resolve({})) }));
vi.mock('$lib/client/client.gen', () => ({ client: { get: vi.fn() } }));

const get = vi.mocked(client.get);

interface Call {
  url: string;
  path?: Record<string, string>;
  query?: Record<string, string>;
}

/** Answers each GET by its path; a number is a refusal with that status. */
function answer(routes: Record<string, unknown>) {
  get.mockImplementation(((call: Call) => {
    const body = {
      '/v1/views': library,
      '/v1/notebooks/{id}/readings': { items: [] },
      ...routes,
    }[call.url];
    const found = typeof body === 'function' ? (body as (c: Call) => unknown)(call) : body;
    return Promise.resolve(
      typeof found === 'number'
        ? { error: {}, response: new Response(null, { status: found }) }
        : { data: found, response: new Response() },
    );
  }) as never);
}

const queries = () =>
  get.mock.calls
    .map(([call]) => call as unknown as Call)
    .filter(call => call.url === '/v1/notebooks')
    .map(call => call.query);

async function open(resource: string, id?: string) {
  page.params = id === undefined ? { resource } : { resource, id };
  await loadViews();
  render(id === undefined ? ResourcePage : ItemPage);
}

beforeEach(() => {
  vi.clearAllMocks();
  forgetViews();
  closeCommandPalette();
});

describe('a list', () => {
  it('draws every row from the document: links, status, references and plain values', async () => {
    answer({ '/v1/notebooks': { items: [blueNotebook] } });
    await open('notebooks');
    const name = await screen.findByRole('link', { name: 'Blue notebook' });
    expect(name).toHaveAttribute('href', '/notebooks/n%201');
    expect(screen.getByRole('heading', { level: 1, name: 'Notebooks' })).toBeVisible();
    expect(screen.getAllByRole('columnheader').map(header => header.textContent.trim())).toEqual([
      expect.stringContaining('Name'),
      'State',
      'Shelf',
      'Owner',
      'Lent',
    ]);
    expect(screen.getByText('torn')).toHaveClass('badge');
    expect(screen.getByRole('link', { name: 's1' })).toHaveAttribute('href', '/shelves/s1');
    expect(screen.queryByRole('link', { name: 'r1' })).toBeNull();
    expect(screen.getByRole('cell', { name: 'No' })).toBeVisible();
  });

  it('sorts, searches and pages on the server', async () => {
    answer({
      '/v1/notebooks': (call: Call) => ({
        items: [blueNotebook],
        ...(call.query?.['cursor'] ? {} : { nextCursor: 'c1' }),
      }),
    });
    await open('notebooks');
    await userEvent.click(await screen.findByRole('button', { name: 'Name' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Name' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    });
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await userEvent.type(screen.getByRole('searchbox'), 'blue');
    const order = { 'sort.key': 'name', 'sort.dir': 'desc' };
    await waitFor(() => {
      expect(queries()).toEqual([
        {},
        { 'sort.key': 'name', 'sort.dir': 'asc' },
        order,
        { ...order, cursor: 'c1' },
        order,
        { ...order, q: 'blue' },
      ]);
    });
  });

  it('tells an empty list from a search that finds nothing', async () => {
    answer({ '/v1/notebooks': { items: [] } });
    await open('notebooks');
    expect(await screen.findByText('No Notebooks')).toBeVisible();
    await userEvent.type(screen.getByRole('searchbox'), 'zz');
    expect(await screen.findByText('Nothing matches “zz”')).toBeVisible();
  });

  it('shows a failure with a way to try again', async () => {
    answer({ '/v1/notebooks': 500 });
    await open('notebooks');
    expect(await screen.findByRole('alert')).toHaveTextContent('orca answered 500');
    answer({ '/v1/notebooks': { items: [blueNotebook] } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Blue notebook' })).toBeVisible();
  });

  it('shows what orca found wrong with the page', async () => {
    const finding = { cause: 'One shelf did not answer', severity: 'warn' };
    answer({ '/v1/notebooks': { items: [blueNotebook], findings: [finding] } });
    await open('notebooks');
    expect(await screen.findByText('One shelf did not answer')).toBeVisible();
  });

  it('says when the caller has no access', async () => {
    answer({ '/v1/notebooks': 403 });
    await open('notebooks');
    expect(await screen.findByText('You do not have access to this page')).toBeVisible();
  });

  it('says when there is no such resource', async () => {
    answer({});
    await open('nothing');
    expect(await screen.findByText('Not found')).toBeVisible();
  });
});

describe('an item', () => {
  it('draws its sections, nested objects and lists, and hides secrets', async () => {
    answer({ '/v1/notebooks/{id}': blueNotebook });
    await open('notebooks', 'n 1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Blue notebook' })).toBeVisible();
    const summary = within(screen.getByRole('article', { name: 'Summary' }));
    expect(summary.getByText('torn')).toHaveClass('badge');
    for (const text of ['Ada', 'Grace', 'lined, A5', 'Hidden'])
      expect(summary.getByText(text)).toBeVisible();
    expect(summary.queryByText('1234')).toBeNull();
    expect(get).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/v1/notebooks/{id}', path: { id: 'n 1' } }),
    );
  });

  it('lists what belongs to it below its sections', async () => {
    answer({
      '/v1/notebooks/{id}': blueNotebook,
      '/v1/notebooks/{id}/readings': { items: [{ reader: 'Edsger' }] },
    });
    await open('notebooks', 'n 1');
    expect(await screen.findByRole('cell', { name: 'Edsger' })).toBeVisible();
    expect(screen.getByRole('table', { name: 'Readings' })).toBeVisible();
    expect(get).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/v1/notebooks/{id}/readings', path: { id: 'n 1' } }),
    );
  });

  it('does not repeat the heading of a section that holds one field', async () => {
    answer({ '/v1/notebooks/{id}': blueNotebook });
    await open('notebooks', 'n 1');
    const notes = within(await screen.findByRole('article', { name: 'Size' }));
    expect(notes.getByText('1.5 MB')).toBeVisible();
    expect(notes.getByText('Size', { selector: 'dt' })).toHaveClass('visually-hidden');
    expect(screen.getByText('Tags', { selector: 'dt' })).not.toHaveClass('visually-hidden');
  });

  it('draws a singleton at its own page', async () => {
    answer({ '/v1/rules-of-the-house': { quiet: true } });
    await open('rules-of-the-house');
    expect(await screen.findByText('Yes')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: 'House Rules' })).toBeVisible();
  });

  it('says when it is gone', async () => {
    answer({ '/v1/notebooks/{id}': 404 });
    await open('notebooks', 'n9');
    expect(await screen.findByText('Not found')).toBeVisible();
  });
});

describe('getting around', () => {
  it('opens the first resource of the navigation from the home page', async () => {
    answer({});
    await loadViews();
    render(Home);
    await waitFor(() => {
      expect(goto).toHaveBeenCalledWith('/notebooks', { replaceState: true });
    });
  });

  it('opens a resource from the command palette', async () => {
    answer({});
    await loadViews();
    render(CommandPalette);
    openCommandPalette();
    await userEvent.type(await screen.findByRole('combobox'), 'shel{Enter}');
    expect(goto).toHaveBeenCalledWith('/shelves');
  });

  it('drops the document of a session that has ended', async () => {
    answer({});
    const loading = loadViews();
    forgetViews();
    await loading;
    render(Home);
    expect(goto).not.toHaveBeenCalled();
    expect(screen.getByRole('img', { name: 'Loading' })).toBeVisible();
  });
});
