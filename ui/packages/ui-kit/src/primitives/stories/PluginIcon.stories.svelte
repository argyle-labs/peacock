<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Icon from '../Icon.svelte';
  import { PLUGIN_ICONS, systemTypeIcon } from '../../icons/pluginIcons';

  const { Story } = defineMeta({
    title: 'Primitives/Icon',
    component: Icon,
    tags: ['autodocs'],
    args: { name: 'proxmox', size: 32 },
  });

  const NAMES = Object.keys(PLUGIN_ICONS).sort();
  const SYSTEM_TYPES = ['unraid', 'proxmox-ve', 'linux', 'macos', 'alpine', 'tailscale', 'garage'];
</script>

<Story name="Default" />

<Story name="Every bundled plugin icon">
  {#snippet template()}
    <div
      style="display:grid; grid-template-columns:repeat(auto-fill, minmax(120px, 1fr)); gap:1rem;"
    >
      {#each NAMES as name (name)}
        <div style="display:flex; align-items:center; gap:0.5rem;">
          <Icon {name} size={28} />
          <code>{name}</code>
        </div>
      {/each}
    </div>
  {/snippet}
</Story>

<Story name="System types and the neutral fallback">
  {#snippet template()}
    <div style="display:flex; flex-direction:column; gap:0.5rem;">
      {#each SYSTEM_TYPES as type (type)}
        <div style="display:flex; align-items:center; gap:0.5rem;">
          <Icon name={systemTypeIcon(type)} size={28} label={type} />
          <code>{type}</code>
        </div>
      {/each}
    </div>
  {/snippet}
</Story>
