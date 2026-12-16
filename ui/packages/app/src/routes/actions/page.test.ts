import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ActionItem } from '$lib/client/types.gen';

vi.mock('$lib/client/sdk.gen', () => ({
  actionList: vi.fn(),
  actionComplete: vi.fn(),
  actionDismiss: vi.fn(),
}));

vi.mock('$lib/stores/notifications', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { actionList, actionComplete, actionDismiss } from '$lib/client/sdk.gen';
import { toast } from '$lib/stores/notifications';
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
        retry: { tool: 'proxmox.post_create_vm_nodes_node_lxc', args: { node: 'node-1' } },
      },
    },
    ...over,
  };
}

describe('actions page', () => {
  beforeEach(() => {
    vi.mocked(actionList).mockReset();
    vi.mocked(actionComplete).mockReset();
    vi.mocked(actionDismiss).mockReset();
    vi.mocked(toast.success).mockReset();
    vi.mocked(toast.error).mockReset();
    vi.mocked(toast.info).mockReset();
  });

  const doneName = 'Done, retry proxmox.permission_missing';
  const dismissName = 'Dismiss proxmox.permission_missing';
  const withPlain = () =>
    item({
      steps: {
        ...item().steps,
        completion: {
          inputs: [
            { name: 'host', label: 'Host', secret: false, arg: 'host' },
            { name: 'password', label: 'Guest password', secret: true, arg: 'password' },
          ],
          retry: { tool: 'proxmox.post_create_vm_nodes_node_lxc', args: { node: 'node-1' } },
        },
      },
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
    const done = await screen.findByRole('button', { name: doneName });
    expect(done).toBeDisabled();
    await fireEvent.input(screen.getByLabelText('Guest password'), { target: { value: 'pw' } });
    expect(done).toBeEnabled();
    await fireEvent.click(done);
    await waitFor(() => {
      expect(actionComplete).toHaveBeenCalledWith({
        body: { id: 'a1', values: [], secretValues: ['password=pw'] },
      });
    });
  });

  it('shows the call Done retries before it runs', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    render(Page);
    expect(
      await screen.findByText('proxmox.post_create_vm_nodes_node_lxc', { selector: '.call code' }),
    ).toBeInTheDocument();
    expect(screen.getByText('{"node":"node-1"}')).toBeInTheDocument();
  });

  it('dismisses an item', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionDismiss).mockResolvedValue({ data: { dismissed: true } } as never);
    render(Page);
    await fireEvent.click(await screen.findByRole('button', { name: dismissName }));
    await waitFor(() => {
      expect(actionDismiss).toHaveBeenCalledWith({ body: { id: 'a1' } });
    });
  });

  it('lists pending and running items with their state', async () => {
    vi.mocked(actionList).mockResolvedValue({
      data: {
        items: [
          item(),
          item({ id: 'a2', code: 'stuck', state: 'running' }),
          item({ id: 'a3', code: 'finished', state: 'completed' }),
        ],
      },
    } as never);
    render(Page);
    expect(await screen.findByText('running')).toBeInTheDocument();
    expect(actionList).toHaveBeenCalledWith({ body: { state: 'all' } });
    expect(screen.queryByText('finished')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Done, retry stuck' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dismiss stuck' })).toBeEnabled();
    expect(screen.getByRole('listitem', { name: 'stuck' })).toBeInTheDocument();
  });

  it('shows loading before the first response', async () => {
    vi.mocked(actionList).mockReturnValue(new Promise(() => undefined) as never);
    render(Page);
    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('shows the load error', async () => {
    vi.mocked(actionList).mockRejectedValue({ error: 'boom' });
    render(Page);
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
  });

  it('passes plain values in values', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [withPlain()] } } as never);
    vi.mocked(actionComplete).mockResolvedValue({
      data: { item: item({ state: 'completed' }) },
    } as never);
    render(Page);
    await fireEvent.input(await screen.findByLabelText('Host'), { target: { value: 'node-1' } });
    await fireEvent.input(screen.getByLabelText('Guest password'), { target: { value: 'pw' } });
    await fireEvent.click(screen.getByRole('button', { name: doneName }));
    await waitFor(() => {
      expect(actionComplete).toHaveBeenCalledWith({
        body: { id: 'a1', values: ['host=node-1'], secretValues: ['password=pw'] },
      });
    });
  });

  it('toasts success, refreshes and clears the input on completion', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionComplete).mockResolvedValue({
      data: { item: item({ state: 'completed' }) },
    } as never);
    render(Page);
    const input = await screen.findByLabelText<HTMLInputElement>('Guest password');
    expect(input).toHaveAttribute('autocomplete', 'new-password');
    await fireEvent.input(input, { target: { value: 'pw' } });
    await fireEvent.click(screen.getByRole('button', { name: doneName }));
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Done');
    });
    expect(actionList).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(input.value).toBe('');
    });
  });

  it('toasts the outcome when the item is still pending', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionComplete).mockResolvedValue({
      data: { item: item({ outcome: 'still lacks SDN.Use' }) },
    } as never);
    render(Page);
    await fireEvent.input(await screen.findByLabelText('Guest password'), {
      target: { value: 'pw' },
    });
    await fireEvent.click(screen.getByRole('button', { name: doneName }));
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('still lacks SDN.Use');
    });
  });

  it('toasts the error and shows the outcome banner when completion fails', async () => {
    vi.mocked(actionList)
      .mockResolvedValueOnce({ data: { items: [item()] } } as never)
      .mockResolvedValue({ data: { items: [item({ outcome: 'retry failed' })] } } as never);
    vi.mocked(actionComplete).mockRejectedValue({ error: 'nope' });
    render(Page);
    await fireEvent.input(await screen.findByLabelText('Guest password'), {
      target: { value: 'pw' },
    });
    await fireEvent.click(screen.getByRole('button', { name: doneName }));
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('nope');
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('retry failed');
  });

  it('removes a dismissed item', async () => {
    vi.mocked(actionList)
      .mockResolvedValueOnce({ data: { items: [item()] } } as never)
      .mockResolvedValue({ data: { items: [] } } as never);
    vi.mocked(actionDismiss).mockResolvedValue({ data: { dismissed: true } } as never);
    render(Page);
    await fireEvent.click(await screen.findByRole('button', { name: dismissName }));
    await waitFor(() => expect(screen.queryByText(grant)).not.toBeInTheDocument());
  });

  it('toasts when dismiss fails', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionDismiss).mockRejectedValue({ error: 'gone' });
    render(Page);
    await fireEvent.click(await screen.findByRole('button', { name: dismissName }));
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('gone');
    });
    expect(screen.getByText(grant)).toBeInTheDocument();
  });

  it('disables the buttons while busy', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    vi.mocked(actionDismiss).mockReturnValue(new Promise(() => undefined) as never);
    render(Page);
    const dismiss = await screen.findByRole('button', { name: dismissName });
    await fireEvent.input(screen.getByLabelText('Guest password'), { target: { value: 'pw' } });
    await fireEvent.click(dismiss);
    await waitFor(() => expect(dismiss).toBeDisabled());
    expect(screen.getByRole('button', { name: doneName })).toBeDisabled();
  });

  it('toasts when the clipboard is unavailable', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    render(Page);
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Copy command for Grant the role to the token' }),
    );
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
    });
  });

  it('toasts when the clipboard rejects', async () => {
    vi.mocked(actionList).mockResolvedValue({ data: { items: [item()] } } as never);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    render(Page);
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Copy command for Grant the role to the token' }),
    );
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Copy failed: denied');
    });
  });
});
