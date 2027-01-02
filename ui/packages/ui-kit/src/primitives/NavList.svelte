<script lang="ts">
  import type { NavListGroup } from '../types';
  import Icon from './Icon.svelte';

  interface Props {
    groups: NavListGroup[];
    /** The `href` of the page on screen. */
    current?: string | undefined;
    ariaLabel: string;
    onnavigate?: () => void;
  }
  let { groups, current, ariaLabel, onnavigate }: Props = $props();

  const id = $props.id();
</script>

<nav aria-label={ariaLabel}>
  {#each groups as group, i (group.key)}
    <div class="group">
      <div class="group-title" id={`${id}-${i}`}>{group.title}</div>
      <ul aria-labelledby={`${id}-${i}`}>
        {#each group.items as item (item.key)}
          <li>
            <a
              class="item"
              href={item.href}
              aria-current={item.href === current ? 'page' : undefined}
              onclick={onnavigate}
              data-sveltekit-noscroll
            >
              <span class="item-icon"><Icon name={item.icon} /></span>
              {item.label}
            </a>
          </li>
        {/each}
      </ul>
    </div>
  {/each}
</nav>

<style>
  nav {
    padding: var(--space-3) 0;
  }
  .group {
    margin-bottom: var(--space-4);
  }
  .group-title {
    margin-bottom: var(--space-1);
    padding: 0 var(--space-4);
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    font-weight: var(--weight-semibold);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: max(40px, var(--tap-min));
    padding: var(--space-1) var(--space-4);
    border-left: 2px solid transparent;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
    text-decoration: none;
  }
  .item:hover,
  .item[aria-current] {
    background: var(--color-surface-2);
    color: var(--color-text);
  }
  .item[aria-current] {
    border-left-color: var(--color-accent);
    font-weight: var(--weight-semibold);
  }
  .item:focus-visible {
    outline-offset: -2px;
  }
  .item-icon {
    display: inline-flex;
    color: var(--color-text-dim);
  }
  .item[aria-current] .item-icon {
    color: var(--color-accent);
  }
</style>
