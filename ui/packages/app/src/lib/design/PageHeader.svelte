<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Icon } from '@peacock/ui-kit';
  import StatusBadge from './StatusBadge.svelte';
  import type { Status } from './types';

  interface Props {
    title: string;
    sub?: string;
    icon?: string;
    status?: Status;
    actions?: Snippet;
  }
  let { title, sub, icon, status, actions }: Props = $props();
</script>

<header class="head">
  <div class="id">
    {#if icon}<Icon name={icon} size={36} label="" />{/if}
    <div class="text">
      <div class="line">
        <h1>{title}</h1>
        {#if status}<StatusBadge {status} />{/if}
      </div>
      {#if sub}<p>{sub}</p>{/if}
    </div>
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  .id {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  .text {
    min-width: 0;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  h1 {
    margin: 0;
    font-size: var(--text-2xl);
    color: var(--color-heading);
    overflow-wrap: anywhere;
  }
  p {
    margin: var(--space-1) 0 0;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
