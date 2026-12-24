<script lang="ts">
  import type { Snippet } from 'svelte';
  import { LinkBar } from '@peacock/ui-kit';
  import { page } from '$app/state';
  import { scopedHref } from '$lib/proposed/targets';
  import AdminArea from '$lib/screens/shared/AdminArea.svelte';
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
          ? page.route.id === '/storage'
          : (page.route.id?.startsWith(area.path) ?? false),
    })),
  );
</script>

<div class="sn-screen">
  <AdminArea>
    <LinkBar label="Storage" items={tabs} />
    {@render children()}
  </AdminArea>
</div>
