<script lang="ts">
  import { page } from '$app/state';
  import { clearMocked, mockedIssues } from '$lib/stores/mocked.svelte';

  let path = '';

  $effect(() => {
    const next = page.url.pathname;
    if (next !== path) {
      path = next;
      clearMocked();
    }
  });

  const issues = $derived(mockedIssues());
</script>

{#if issues.length}
  <div class="banner" role="status" aria-label="Mocked data">
    <span class="tag">Mocked</span>
    <span>orca serves mock data on this screen until</span>
    {#each issues as issue (issue)}
      <a href={issue} target="_blank" rel="noreferrer">{issue.replace(/^.*\/issues\//, 'orca#')}</a>
    {/each}
    <span>lands.</span>
  </div>
{/if}

<style>
  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3);
    background: var(--color-warning);
    color: var(--color-bg);
    font-size: var(--text-xs);
    font-weight: var(--weight-semibold);
  }
  .tag {
    padding: 0 var(--space-2);
    border: 1px solid currentColor;
    border-radius: var(--radius-sm);
    text-transform: uppercase;
  }
  a {
    color: inherit;
  }
</style>
