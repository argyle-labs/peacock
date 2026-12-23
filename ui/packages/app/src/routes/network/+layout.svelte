<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import LinkBar from '$lib/screens/shared/LinkBar.svelte';
  import '$lib/screens/shared/screen.css';

  let { children }: { children: Snippet } = $props();

  const areas = [
    { label: 'Routes', path: '/network' },
    { label: 'Interfaces', path: '/network/interfaces' },
    { label: 'Router', path: '/network/router' },
    { label: 'DNS', path: '/network/dns' },
    { label: 'Migrate', path: '/network/migrate' },
  ] as const;
  const tabs = $derived(
    areas.map(area => ({
      label: area.label,
      href: resolve(area.path),
      current:
        area.path === '/network'
          ? page.url.pathname === resolve('/network') ||
            page.url.pathname === resolve('/network/entity')
          : page.url.pathname.startsWith(resolve(area.path)),
    })),
  );
</script>

<div class="sn-screen">
  <LinkBar label="Network" items={tabs} />
  {@render children()}
</div>
