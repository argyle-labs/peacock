<script lang="ts">
  import { Badge, relTime, type Tone } from '@peacock/ui-kit';
  import type { MountEvent, MountEventKind } from '$lib/proposed/storage';

  let { events }: { events: MountEvent[] } = $props();

  const kinds: Record<MountEventKind, { label: string; tone: Tone }> = {
    failover: { label: 'failover', tone: 'warning' },
    failback: { label: 'failback', tone: 'success' },
    failback_pending: { label: 'failback waiting', tone: 'info' },
    remount: { label: 'remount', tone: 'info' },
    write_denied: { label: 'writes denied', tone: 'warning' },
    repaired: { label: 'repaired', tone: 'success' },
    reordered: { label: 'ranked', tone: 'accent' },
  };
</script>

<ol class="timeline">
  {#each events as event (event.id)}
    <li>
      <span class="when">{relTime(event.atMs).text}</span>
      <div class="what">
        <div class="title">
          <Badge tone={kinds[event.kind].tone}>{kinds[event.kind].label}</Badge>
          <span>{event.title}</span>
        </div>
        <p class="reason">{event.reason}</p>
      </div>
    </li>
  {/each}
</ol>

<style>
  .timeline {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    border-left: 2px solid var(--color-border);
  }
  li {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: var(--space-2);
    padding-left: var(--space-3);
  }
  .when {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    padding-top: 2px;
  }
  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font-weight: var(--weight-medium);
    font-size: var(--text-sm);
  }
  .reason {
    margin: var(--space-1) 0 0;
    color: var(--color-text-muted);
    font-size: var(--text-xs);
  }
</style>
