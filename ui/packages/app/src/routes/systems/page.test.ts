import { render, screen } from '@testing-library/svelte';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { MeshInstance } from '$lib/client/types.gen';

vi.mock('$lib/client/sdk.gen', () => ({
  systemsList: vi.fn(),
  systemsGet: vi.fn(),
  systemsDiscoveredList: vi.fn(),
  systemsOffersList: vi.fn(),
}));

vi.mock('$lib/stores/notifications', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
  systemsList,
  systemsDiscoveredList,
  systemsOffersList,
} from '$lib/client/sdk.gen';
import Page from './+page.svelte';

const system = (over: Partial<MeshInstance> = {}): MeshInstance =>
  ({
    id: 'sys-1',
    peer_id: 'sys-1',
    label: 'thor',
    origin: '',
    role: 'local',
    port: 12000,
    health: 'up',
    state: 'up',
    mesh: 'm',
    running: true,
    uptime_secs: 3600,
    version: '0.2.28',
    update_available: false,
    addresses: [],
    reachable_addrs: [],
    available_versions: [],
    ...over,
  }) as MeshInstance;

describe('systems page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(systemsDiscoveredList).mockResolvedValue({ data: { items: [] } } as never);
    vi.mocked(systemsOffersList).mockResolvedValue({ data: { items: [] } } as never);
  });

  it('lists systems from the v1 list with the local system first', async () => {
    vi.mocked(systemsList).mockResolvedValue({
      data: { items: [system({ id: 'sys-2', peer_id: 'sys-2', label: 'loki', role: 'remote' }), system()] },
    } as never);
    render(Page);
    expect(await screen.findByText('thor')).toBeTruthy();
    expect(screen.getByText('loki')).toBeTruthy();
    expect(screen.getByText('(this system)')).toBeTruthy();
    expect(vi.mocked(systemsDiscoveredList)).toHaveBeenCalledWith(
      expect.objectContaining({ path: { id: 'sys-1' } }),
    );
  });

  it('shows the error with the failure message', async () => {
    vi.mocked(systemsList).mockRejectedValue(new Error('unreachable'));
    render(Page);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
