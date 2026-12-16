<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Card from '../Card.svelte';
  import Button from '../Button.svelte';
  import Badge from '../Badge.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Card',
    component: Card,
    tags: ['autodocs'],
  });
</script>

<Story name="Titled with count and action">
  {#snippet template()}
    <div style="max-width:420px;">
      <Card title="Libraries" count={3}>
        {#snippet actions()}<Button size="sm" variant="secondary">Scan all</Button>{/snippet}
        <div style="display:flex; gap:0.5rem;">
          <Badge kind="lxc">LXC 104</Badge>
          <Badge kind="proxmox">Proxmox</Badge>
        </div>
      </Card>
    </div>
  {/snippet}
</Story>

<Story name="Dark">
  {#snippet template()}
    <div data-mode="dark" style="padding:1rem; background:var(--color-bg); max-width:420px;">
      <Card title="Storage" count={4}>
        <span>rootfs</span>
      </Card>
    </div>
  {/snippet}
</Story>
