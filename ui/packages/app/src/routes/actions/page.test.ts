import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ActivityItem } from '$lib/client/types.gen';

vi.mock('$lib/client/sdk.gen', () => ({
  activitiesList: vi.fn(),
  activitiesPatch: vi.fn(),
}));

vi.mock('$lib/stores/notifications', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { activitiesList, activitiesPatch } from '$lib/client/sdk.gen';
import { toast } from '$lib/stores/notifications';
import Page from './+page.svelte';

function item(over: Partial<ActivityItem> = {}): ActivityItem {
  return {
    id: 'a1',
    kind: 'action',
    tool: 'proxmox.post_create_vm_nodes_node_lxc',
    code: 'proxmox.permission_missing',
    detail: 'lacks SDN.Use',
    state: 'pending',
    principal: 'alice',
    changes: [],
    refusals: [],
    health: { state: 'ok' },
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    steps: {
      reason: 'orca@pve!orca lacks SDN.Use',
      steps: [{ title: 'Grant the role', detail: 'Gives SDN.Use', command: 'pveum acl modify' }],
      completion: {
        inputs: [{ name: 'password', label: 'Guest password', secret: true, arg: 'password' }],
      },
    },
    ...over,
  } as ActivityItem;
}

const page = (items: ActivityItem[]) => ({ data: { items } });

describe('actions page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists pending actions with their steps', async () => {
    vi.mocked(activitiesList).mockResolvedValue(page([item()]) as never);
    render(Page);
    expect(await screen.findByText('orca@pve!orca lacks SDN.Use')).toBeTruthy();
    expect(screen.getByText('pveum acl modify')).toBeTruthy();
    expect(vi.mocked(activitiesList)).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ filter: { kind: 'action' } }) }),
    );
  });

  it('completes an action by patching its state with the entered values', async () => {
    vi.mocked(activitiesList).mockResolvedValue(page([item()]) as never);
    vi.mocked(activitiesPatch).mockResolvedValue({
      data: { kind: 'applied', value: item({ state: 'completed' }) },
    } as never);
    render(Page);
    const input = await screen.findByLabelText('Guest password');
    await fireEvent.input(input, { target: { value: 'pw' } });
    await fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
    await waitFor(() => {
      expect(vi.mocked(activitiesPatch)).toHaveBeenCalledWith({
        path: { id: 'a1' },
        body: { state: 'completed', values: [], secretValues: ['password=pw'] },
      });
    });
    expect(vi.mocked(toast.success)).toHaveBeenCalledWith('Done');
  });

  it('dismisses an action', async () => {
    vi.mocked(activitiesList).mockResolvedValue(page([item()]) as never);
    vi.mocked(activitiesPatch).mockResolvedValue({ data: { kind: 'applied' } } as never);
    render(Page);
    await fireEvent.click(await screen.findByRole('button', { name: /^Dismiss/ }));
    await waitFor(() => {
      expect(vi.mocked(activitiesPatch)).toHaveBeenCalledWith({
        path: { id: 'a1' },
        body: { state: 'dismissed' },
      });
    });
  });
});
