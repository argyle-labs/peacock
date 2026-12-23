<script lang="ts">
  import { Badge, SectionHead } from '@peacock/ui-kit';
  import { firstSentence, type VerbGroup } from '$lib/control/view';

  let { groups, emptyText }: { groups: VerbGroup[]; emptyText: string } = $props();
</script>

{#if groups.length === 0}
  <p class="empty">{emptyText}</p>
{/if}
{#each groups as group (group.name)}
  <section class="group">
    <SectionHead title={group.name} />
    <ul>
      {#each group.items as item (item.verb.operationId)}
        <li>
          <div class="head">
            <a class="name" href={item.href}>{item.verb.name}</a>
            {#if item.verb.risk === 'high'}<Badge tone="error">high risk</Badge>{/if}
            {#if item.verb.mutates}<Badge tone="info">plan first</Badge>{/if}
          </div>
          {#if item.verb.description}
            <p class="description">{firstSentence(item.verb.description)}</p>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: var(--space-2);
  }
  li {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  a {
    color: var(--color-text);
    text-decoration: none;
  }
  a:hover {
    color: var(--color-accent);
  }
  .name {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
    overflow-wrap: anywhere;
  }
  .description {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }
  .empty {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
