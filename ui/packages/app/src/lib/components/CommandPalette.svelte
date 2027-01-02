<script lang="ts">
  import { CommandMenu } from '@peacock/ui-kit';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { isCommandPaletteOpen, closeCommandPalette } from '$lib/stores/commandPalette.svelte';
  import { navigation } from '$lib/views/links';
  import { viewsDocument } from '$lib/views/store.svelte';

  const entries = $derived.by(() => {
    const views = viewsDocument();
    if (!views) return [];
    return navigation(views).flatMap(group =>
      group.items.map(item => ({ ...item, group: group.title })),
    );
  });
</script>

<CommandMenu
  open={isCommandPaletteOpen()}
  {entries}
  ariaLabel="Command palette"
  placeholder="Search pages…"
  emptyText="No matching pages"
  onselect={(entry: { key: string }) => void goto(resolve('/[resource]', { resource: entry.key }))}
  onclose={closeCommandPalette}
/>
