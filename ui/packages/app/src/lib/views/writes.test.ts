import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { client } from '$lib/client/client.gen';
import { activitiesPatch } from '$lib/client/sdk.gen';
import { sessionSnapshot } from '$lib/stores/session.svelte';
import { blueNotebook, library, notebooks } from './fixture';
import { collectionOperations, itemOperations } from './operations';
import Operations from './Operations.svelte';

vi.mock('$lib/client/sdk.gen', () => ({ activitiesPatch: vi.fn() }));
vi.mock('$lib/client/client.gen', () => ({ client: { get: vi.fn(), request: vi.fn() } }));
vi.mock('$lib/stores/session.svelte', () => ({
  sessionSnapshot: vi.fn(),
  refreshSession: vi.fn(),
}));

const request = vi.mocked(client.request);
const plan = {
  tool: 'notebooks.write',
  summary: 'write one notebook',
  detailed: true,
  changes: [{ target: 'Red', action: 'write' }],
  risk: 'medium',
  confirmation: { kind: 'click' },
};
const planned = (over = {}) => ({
  data: { kind: 'plan', plan: { ...plan, ...over } },
  response: new Response(),
});
const applied = (value: unknown) => ({
  data: { kind: 'applied', value },
  response: new Response(),
});
const refused = (status: number, error: object) => ({
  error,
  response: new Response(null, { status }),
});
const answers = (...all: object[]) => {
  for (const one of all) request.mockResolvedValueOnce(one);
};

const signIn = (...roles: string[]) => {
  vi.mocked(sessionSnapshot).mockReturnValue({
    kind: 'signed-in',
    user: { role: roles.at(-1), roles },
  } as never);
};

const onapplied = vi.fn();
const show = (operations: object) =>
  render(Operations, {
    document: library,
    view: notebooks,
    verbs: [],
    onapplied,
    ...operations,
  });
const showItem = () => show(itemOperations(notebooks, blueNotebook, 'n 1'));
const press = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};

beforeEach(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.resetAllMocks();
  signIn('any', 'user', 'admin', 'super-admin');
  vi.mocked(client.get).mockResolvedValue({
    data: { items: [] },
    response: new Response(),
  });
});

describe('what a role is offered', () => {
  it('is only what its access allows', async () => {
    signIn('any', 'user');
    showItem();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    await press('Actions');
    expect(screen.getByRole('button', { name: 'Lend' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Burn' })).toBeNull();
  });
});

describe('a write', () => {
  it('is checked, planned, confirmed and then applied', async () => {
    answers(planned(), applied({ id: 'n2', name: 'Red' }));
    show({ verbs: collectionOperations(notebooks) });
    await press('New Notebook');
    await press('Continue');
    expect(await screen.findByText('Required.')).toBeVisible();
    expect(request).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/^Name/), 'Red');
    await press('Continue');
    expect(await screen.findByText('write one notebook')).toBeVisible();
    expect(onapplied).not.toHaveBeenCalled();
    await press('Apply');
    await waitFor(() => {
      expect(onapplied).toHaveBeenCalledWith(expect.objectContaining({ key: 'create' }), {
        id: 'n2',
        name: 'Red',
      });
    });
    const call = { method: 'POST', url: '/v1/notebooks', body: { name: 'Red' } };
    expect(request).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ ...call, query: { dryRun: 'true' } }),
    );
    expect(request.mock.calls[1]?.[0]).toMatchObject(call);
    expect(request.mock.calls[1]?.[0]).not.toHaveProperty('query');
  });

  it('applies the very plan orca kept, with the phrase it asks for', async () => {
    answers(planned({ planId: 'p1', confirmation: { kind: 'typed', phrase: 'n 1@here' } }));
    vi.mocked(activitiesPatch).mockResolvedValueOnce(applied(null) as never);
    showItem();
    await press('Delete');
    await userEvent.type(await screen.findByLabelText(/n 1@here/), 'n 1@here');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    );
    await waitFor(() => {
      expect(activitiesPatch).toHaveBeenCalledWith(
        expect.objectContaining({
          path: { id: 'p1' },
          body: { state: 'completed', confirmation: 'n 1@here' },
        }),
      );
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('cannot be confirmed while orca refuses part of it', async () => {
    answers(planned({ refusals: [{ item: 'n 1', reason: 'it is lent' }] }));
    showItem();
    await press('Delete');
    expect(await screen.findByText('it is lent')).toBeVisible();
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    ).toBeDisabled();
  });

  it('is not sent when an edit changes nothing', async () => {
    showItem();
    await press('Edit');
    await press('Continue');
    expect(await screen.findByText('Nothing has changed.')).toBeVisible();
    expect(request).not.toHaveBeenCalled();
  });

  it('asks before an action that cannot be planned', async () => {
    answers(applied({ ash: 3 }));
    showItem();
    await press('Actions');
    await press('Burn');
    expect(await screen.findByText('orca cannot preview this operation')).toBeVisible();
    expect(request).not.toHaveBeenCalled();
    await press('Apply');
    expect(await screen.findByText('ash')).toBeVisible();
  });
});

describe('a refusal', () => {
  it('is shown beside the field it names', async () => {
    answers(refused(400, { message: 'invalid args for notebooks.patch: name: already taken' }));
    showItem();
    await press('Edit');
    await userEvent.type(screen.getByLabelText(/^Name/), '!');
    await press('Continue');
    await waitFor(() => {
      expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription(/already taken/);
    });
  });

  it('for a step-up says so, with the way out', async () => {
    answers(
      refused(403, {
        message: 'permission denied',
        remediation: [
          { type: 'manual', reason: 'Prove it is you', steps: [{ title: 'Step', detail: 'Go' }] },
        ],
      }),
    );
    showItem();
    await press('Actions');
    await press('Lend');
    await userEvent.type(screen.getByLabelText(/^To/), 'Ada');
    await press('Continue');
    expect(await screen.findByText('permission denied')).toBeVisible();
    expect(screen.getByText('This needs a fresh step-up.')).toBeVisible();
    expect(screen.getByText('Prove it is you')).toBeVisible();
  });
});
