<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { SectionHead, DataTable, Badge, Button } from '@peacock/ui-kit';
  import { releasesList, releasesPatch } from '$lib/client/sdk.gen';
  import type { PluginRelease, Promotion, Stage, Finding } from '$lib/client/types.gen';
  import { unwrap } from '$lib/stores/runTool';
  import { toast } from '$lib/stores/notifications';
  import { createPoller } from '$lib/utils/polling';
  import { tableColumns, type Column } from '$lib/pages/descriptor';
  import { errorMessage } from '$lib/utils/error';

  let releases = $state<PluginRelease[]>([]);
  let findings = $state<Finding[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let busy = $state<Record<string, boolean>>({});

  const next: Record<Stage, Promotion | null> = {
    draft: 'prerelease',
    prerelease: 'stable',
    stable: null,
  };

  const stages: { stage: Stage; title: string; empty: string }[] = [
    { stage: 'draft', title: 'Drafts', empty: 'No drafts awaiting approval' },
    { stage: 'prerelease', title: 'Prereleases', empty: 'No prereleases' },
    { stage: 'stable', title: 'Stable', empty: 'No stable releases' },
  ];

  async function refresh() {
    try {
      const page = await unwrap(releasesList({ query: { limit: 200 } }));
      releases = page.items;
      findings = page.findings ?? [];
      error = null;
    } catch (e) {
      error = errorMessage(e);
      toast.error(`releases: ${error}`);
    } finally {
      loading = false;
    }
  }

  async function promote(r: PluginRelease, state: Promotion) {
    busy[r.id] = true;
    try {
      const out = await unwrap(
        releasesPatch({
          path: { id: r.id },
          body: { repoUrl: r.repoUrl, tag: r.tag, host: r.host, state },
        }),
      );
      if (out.kind === 'applied') toast.success(`${r.tag} is now ${state}`);
      else toast.info(`${r.tag}: promotion is waiting on approval`);
      await refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      busy[r.id] = false;
    }
  }

  function repoName(url: string): string {
    return url.replace(/\/$/, '').split('/').slice(-2).join('/');
  }

  const poller = createPoller({ fn: refresh, intervalMs: 30000 });
  onMount(poller.start);
  onDestroy(poller.stop);
</script>

<svelte:head><title>releases · orca</title></svelte:head>

{#snippet repoCell(r: PluginRelease)}
  <a class="link" href={r.repoUrl} target="_blank" rel="external noopener noreferrer"
    >{repoName(r.repoUrl)}</a
  >
{/snippet}
{#snippet tagCell(r: PluginRelease)}<span class="mono">{r.tag}</span>{/snippet}
{#snippet hostCell(r: PluginRelease)}<span class="dim">{r.host}</span>{/snippet}
{#snippet assetsCell(r: PluginRelease)}
  <Badge tone={r.assets > 0 ? 'neutral' : 'warning'}>{r.assets}</Badge>
{/snippet}
{#snippet promoteCell(r: PluginRelease)}
  {@const to = next[r.stage]}
  {#if to}
    <Button
      size="sm"
      ariaLabel={`Promote ${repoName(r.repoUrl)} ${r.tag} to ${to}`}
      disabled={busy[r.id] === true}
      onclick={() => promote(r, to)}>Promote to {to}</Button
    >
  {:else}
    <span class="dim">—</span>
  {/if}
{/snippet}

<div class="page">
  {#if error}
    <p class="banner-error" role="alert">Failed to refresh releases: {error}</p>
  {/if}
  {#each findings as f, i (i)}
    <div class="banner-warn" role="status">
      <strong>{f.subject}</strong>
      <span>{f.cause}{f.detail ? ` · ${f.detail}` : ''}</span>
      {#each f.remediation ?? [] as rem, j (j)}
        {#if rem.type === 'manual'}
          <span>{rem.reason}</span>
          {#each rem.steps as step, k (k)}<span>{step.title}{step.command ? `: ${step.command}` : ''}</span>{/each}
        {:else}
          <code>{rem.tool}</code>
        {/if}
      {/each}
    </div>
  {/each}

  {#each stages as s (s.stage)}
    <section aria-label={s.title}>
      <SectionHead title={s.title} />
      <DataTable
        columns={tableColumns([
          { key: 'repo', label: 'Repository', cell: repoCell },
          { key: 'tag', label: 'Tag', cell: tagCell },
          { key: 'host', label: 'Forge', cell: hostCell },
          { key: 'assets', label: 'Assets', width: '80px', cell: assetsCell },
          { key: 'promote', label: 'Promote', width: '180px', cell: promoteCell },
        ] satisfies Column<PluginRelease>[])}
        rows={releases.filter(r => r.stage === s.stage)}
        rowKey={(r: PluginRelease) => r.id}
        {loading}
        emptyText={s.empty}
      />
    </section>
  {/each}
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  h3 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-sm);
    color: var(--color-text);
  }
  .banner-error {
    background: color-mix(in srgb, var(--color-error) 15%, transparent);
    border: 1px solid var(--color-error);
    color: var(--color-error);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    margin: 0;
  }
  .banner-info {
    border: 1px solid var(--color-info);
    color: var(--color-text);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    margin: 0;
  }
  .banner-warn {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    border: 1px solid var(--color-warning);
    color: var(--color-text);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    margin: 0;
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    margin: 0;
  }
  .link {
    color: var(--color-accent);
  }
  .link:focus-visible,
  summary:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .health,
  .chips {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
  }
  .failures {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .failure {
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    padding: var(--space-2) var(--space-3);
  }
  .failure-head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .failure-step {
    margin: var(--space-1) 0;
    font-size: var(--text-sm);
  }
  summary {
    cursor: pointer;
    font-size: var(--text-sm);
  }
  .log {
    max-height: 320px;
    overflow: auto;
    font-size: var(--text-xs);
    white-space: pre-wrap;
    margin: var(--space-1) 0 0;
  }
</style>
