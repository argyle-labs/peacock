<script lang="ts">
  import { targetHref, type Target } from './links';

  interface Crumb {
    label: string;
    target?: Target;
  }
  let { crumbs }: { crumbs: Crumb[] } = $props();
</script>

<nav aria-label="Breadcrumb">
  <ol>
    {#each crumbs as crumb, i (i)}
      <li>
        {#if crumb.target}<a href={targetHref(crumb.target)}>{crumb.label}</a>{:else}<span aria-current="page"
            >{crumb.label}</span
          >{/if}
      </li>
    {/each}
  </ol>
</nav>

<style>
  ol {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: 0 0 var(--space-2);
    padding: 0;
    list-style: none;
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  li + li::before {
    content: '/';
    margin-right: var(--space-1);
  }
  a {
    color: var(--color-accent);
    text-decoration: none;
  }
</style>
