import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PluginRelease } from '$lib/client/types.gen';

vi.mock('$lib/client/sdk.gen', () => ({
  releasesList: vi.fn(),
  releasesPatch: vi.fn(),
}));

vi.mock('$lib/stores/notifications', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { releasesList, releasesPatch } from '$lib/client/sdk.gen';
import Page from './+page.svelte';

const release = (over: Partial<PluginRelease> = {}): PluginRelease => ({
  id: 'r1',
  host: 'gitea.example',
  repoUrl: 'https://gitea.example/argyle-labs/orca',
  tag: 'v1.0.0',
  stage: 'draft',
  assets: 3,
  ...over,
});

describe('releases page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('groups releases by stage', async () => {
    vi.mocked(releasesList).mockResolvedValue({
      data: { items: [release(), release({ id: 'r2', tag: 'v0.9.0', stage: 'stable' })] },
    } as never);
    render(Page);
    expect(await screen.findByText('v1.0.0')).toBeTruthy();
    expect(screen.getByText('v0.9.0')).toBeTruthy();
    expect(screen.getByText('No prereleases')).toBeTruthy();
  });

  it('promotes a draft to prerelease', async () => {
    vi.mocked(releasesList).mockResolvedValue({ data: { items: [release()] } } as never);
    vi.mocked(releasesPatch).mockResolvedValue({ data: { kind: 'applied' } } as never);
    render(Page);
    await fireEvent.click(await screen.findByRole('button', { name: /Promote .* to prerelease/ }));
    await waitFor(() => {
      expect(vi.mocked(releasesPatch)).toHaveBeenCalledWith({
        path: { id: 'r1' },
        body: {
          repoUrl: 'https://gitea.example/argyle-labs/orca',
          tag: 'v1.0.0',
          host: 'gitea.example',
          state: 'prerelease',
        },
      });
    });
  });
});
