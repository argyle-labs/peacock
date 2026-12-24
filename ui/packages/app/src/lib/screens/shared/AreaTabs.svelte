<script lang="ts">
  import { LinkBar } from '@peacock/ui-kit';
  import { page } from '$app/state';
  import { hrefOf } from '$lib/proposed/targets';
  import { useView } from '$lib/stores/view.svelte';

  let { area }: { area: string } = $props();

  const nav = useView('nav.view', () => ({}));
  const item = $derived(
    nav.data?.sections.flatMap(section => section.items).find(i => i.id === area) ?? null,
  );
  const tabs = $derived.by(() => {
    const links = (item?.children ?? []).map(child => ({
      label: child.label,
      href: hrefOf(child.target),
    }));
    const path = page.url.pathname;
    const current = links
      .filter(link => path === link.href || path.startsWith(`${link.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0];
    return links.map(link => ({ ...link, current: link === current }));
  });
</script>

{#if item && tabs.length}<LinkBar label={item.label} items={tabs} />{/if}
