<script lang="ts">
  import type { Snippet } from 'svelte';
  import { LinkBar } from '@peacock/ui-kit';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import AdminArea from '$lib/screens/shared/AdminArea.svelte';
  import '$lib/screens/shared/screen.css';

  let { children }: { children: Snippet } = $props();

  const areas = [
    { label: 'Routes', path: '/network', routes: ['/network', '/network/entities/[id]'] },
    { label: 'Interfaces', path: '/network/interfaces', routes: ['/network/interfaces'] },
    { label: 'Router', path: '/network/router', routes: ['/network/router'] },
    { label: 'DNS', path: '/network/dns', routes: ['/network/dns'] },
    {
      label: 'Migrate',
      path: '/network/migrate',
      routes: ['/network/migrate', '/network/migrate/[id]'],
    },
  ] as const;
  const tabs = $derived(
    areas.map(area => ({
      label: area.label,
      href: resolve(area.path),
      current: area.routes.some(route => route === page.route.id),
    })),
  );
</script>

<div class="sn-screen">
  <AdminArea>
    <LinkBar label="Network" items={tabs} />
    {@render children()}
  </AdminArea>
</div>
