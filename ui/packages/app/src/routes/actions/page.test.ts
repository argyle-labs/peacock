import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ActionItem } from '$lib/client/types.gen';

vi.mock('$lib/client/sdk.gen', () => ({
  actionList: vi.fn(),
  actionComplete: vi.fn(),
  actionDismiss: vi.fn(),
}));

import { actionList, actionComplete, actionDismiss } from '$lib/client/sdk.gen';
import Page from './+page.svelte';

const grant =
  "sudo /usr/sbin/pveum acl modify /sdn/zones/localnetwork/vmbr0 --tokens 'orca@pve!orca' --roles PVESDNUser";

function item(over: Partial<ActionItem> = {}): ActionItem {
  return {
    id: 'a1',
    dedupKey: 'k',
    tool: 'proxmox.post_create_vm_nodes_node_lxc',
    code: 'proxmox.permission_missing',
    detail: 'lacks SDN.Use',
    state: 'pending',
    principal: 'alice',
    role: 'admin',
    createdAt: 0,
    updatedAt: 0,
    steps: {
      reason: 'orca@pve!orca lacks SDN.Use on /sdn/zones/localnetwork/vmbr0',
      missingAccess: {
        type: 'permission',
        principal: 'orca@pve!orca',
        privilege: 'SDN.Use',
        path: '/sdn/zones/localnetwork/vmbr0',
        role: 'PVESDNUser',
      },
      steps: [
        {
          title: 'Grant the role to the token',
          detail: 'Gives the token SDN.Use',
          command: grant,
          host: 'any node of the Proxmox cluster',
          runAs: 'a sudoer on that node',
        },
      ],
      completion: {
        inputs: [{ name: 'password', label: 'Guest password', secret: true, arg: 'password' }],
        retry: { tool: 'proxmox.post_create_vm_nodes_node_lxc', args: { node: 'thor' } },
      },
    },
    ...over,
  } as ActionItem;
}

describe('actions page', () => {
  beforeEach(() => {
    vi.mocked(actionList).mockReset();
    vi.mocked(actionComplete).mockReset();
    vi.mocked(actionDismiss).mockReset();
  });

  it('says when nothing is pending', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [] } } as never);
    render(Page);
    expect(await screen.findByText('Nothing to do')).toBeInTheDocument();
  });

  it('shows the missing access, the command, where it runs and as whom', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    render(Page);
    expect(await screen.findByText(grant)).toBeInTheDocument();
    expect(screen.getByText('raised by alice (admin)')).toBeInTheDocument();
    expect(
      screen.getByText('orca@pve!orca lacks SDN.Use on /sdn/zones/localnetwork/vmbr0', {
        selector: 'p.dim',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('any node of the Proxmox cluster · as a sudoer on that node'),
    ).toBeInTheDocument();
  });

  it('passes the values back and retries on Done', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionComplete).mockResolvedValue({ data: {} } as never);
    render(Page);
    const done = await screen.findByRole('button', { name: 'Done, retry' });
    expect(done).toBeDisabled();
    await fireEvent.input(screen.getByLabelText('Guest password'), { target: { value: 'pw' } });
    expect(done).toBeEnabled();
    await fireEvent.click(done);
    await waitFor(() =>
      expect(actionComplete).toHaveBeenCalledWith({
        body: { id: 'a1', values: [], secretValues: ['password=pw'] },
      }),
    );
  });

  it('shows the call Done retries before it runs', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    render(Page);
    expect(
      await screen.findByText('proxmox.post_create_vm_nodes_node_lxc', { selector: '.call code' }),
    ).toBeInTheDocument();
    expect(screen.getByText('{"node":"thor"}')).toBeInTheDocument();
  });

  it('dismisses an item', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionDismiss).mockResolvedValue({ data: { dismissed: true } } as never);
    render(Page);
    await fireEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(actionDismiss).toHaveBeenCalledWith({ body: { id: 'a1' } }));
  });
});
