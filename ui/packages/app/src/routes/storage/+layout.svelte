<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { scopedHref } from '$lib/proposed/targets';
  import LinkBar from '$lib/screens/shared/LinkBar.svelte';
  import '$lib/screens/shared/screen.css';

  let { children }: { children: Snippet } = $props();

  const system = $derived(page.url.searchParams.get('system'));
  const areas = [
    { label: 'Overview', path: '/storage' },
    { label: 'Disks', path: '/storage/disks' },
    { label: 'Mounts', path: '/storage/mounts' },
    { label: 'Replication', path: '/storage/replication' },
  ] as const;
  const tabs = $derived(
    areas.map(area => ({
      label: area.label,
      href: scopedHref(area.path, system),
      current:
        area.path === '/storage'
          ? page.url.pathname === resolve('/storage')
          : area.path === '/storage/mounts'
            ? page.url.pathname.startsWith(resolve('/storage/mount'))
            : page.url.pathname.startsWith(resolve(area.path)),
    })),
  );
</script>

<div class="sn-screen">
  <LinkBar label="Storage" items={tabs} />
  {@render children()}
</div>
