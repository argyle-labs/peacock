<script lang="ts">
  import { HealthBadge } from '@peacock/ui-kit';
  import type { RemediationView } from '$lib/proposed/plan';
  import Actions from './Actions.svelte';
  import Txt from './Txt.svelte';

  let { remediation, href = null }: { remediation: RemediationView; href?: string | null } =
    $props();
</script>

<div class="remediation">
  <div class="what">
    <HealthBadge health={remediation.health} />
    {#if href}
      <a class="title" {href}><Txt value={remediation.title} /></a>
    {:else}
      <span class="title"><Txt value={remediation.title} /></span>
    {/if}
  </div>
  {#if remediation.cause}<p class="cause"><Txt value={remediation.cause} /></p>{/if}
  <Actions actions={remediation.actions} />
</div>

<style>
  .remediation {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .what {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .title {
    font-weight: var(--weight-semibold);
    color: var(--color-text);
    text-decoration: none;
  }
  a.title:hover {
    text-decoration: underline;
  }
  .cause {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
</style>
