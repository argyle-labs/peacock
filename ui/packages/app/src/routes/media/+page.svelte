<script lang="ts">
  import { Chip, SectionHead } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import MediaGrid from '$lib/design/MediaGrid.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import { design } from '$lib/design/source.svelte';

  const data = $derived(design());
  const libraries = $derived([...new Set(data.media.map(m => m.library))]);
  const continuing = $derived(data.media.filter(m => m.progress !== null));
  let filter = $state<string | null>(null);
  const shown = $derived(data.media.filter(m => filter === null || m.library === filter));
</script>

<svelte:head><title>Media · orca</title></svelte:head>

<PageHeader title="Media" />

{#if data.media.length === 0}
  <Empty text="No libraries are shared with you yet." />
{:else}
  {#if continuing.length > 0}
    <section>
      <SectionHead title="Continue watching" />
      <MediaGrid items={continuing} />
    </section>
  {/if}
  <section>
    <SectionHead title="Libraries" />
    <div class="chips">
      <Chip selected={filter === null} onclick={() => (filter = null)}>All</Chip>
      {#each libraries as lib (lib)}
        <Chip selected={filter === lib} onclick={() => (filter = lib)}>{lib}</Chip>
      {/each}
    </div>
    <MediaGrid items={shown} />
  </section>
{/if}

<style>
  section {
    margin-bottom: var(--space-8);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
  }
</style>
