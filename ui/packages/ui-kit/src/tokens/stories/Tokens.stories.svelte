<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ColorSwatch from './ColorSwatch.svelte';

  const { Story } = defineMeta({
    title: 'Tokens/Colors',
    tags: ['autodocs'],
  });

  const SCOPES = [
    { label: 'light', mode: 'light', look: undefined },
    { label: 'dark', mode: 'dark', look: undefined },
    { label: 'media', mode: 'dark', look: 'media' },
  ] as const;

  const RAMP = [
    '--color-red',
    '--color-orange',
    '--color-amber',
    '--color-yellow',
    '--color-green',
    '--color-emerald',
    '--color-teal',
    '--color-cyan',
    '--color-blue',
    '--color-indigo',
    '--color-violet',
    '--color-purple',
    '--color-pink',
    '--color-gray',
  ];

  const SEMANTIC = [
    '--color-success',
    '--color-warning',
    '--color-error',
    '--color-info',
    '--color-accent',
    '--color-accent-dim',
    '--color-accent-soft',
    '--color-heading',
    '--color-surface',
    '--color-border',
  ];

  const KINDS = [
    '--kind-proxmox',
    '--kind-storage',
    '--kind-workstation',
    '--kind-lxc',
    '--kind-vm',
    '--kind-switch',
  ];
</script>

{#snippet swatches(tokens: string[])}
  <div style="display:flex; flex-direction:column; gap:1.5rem;">
    {#each SCOPES as scope (scope.label)}
      <div data-mode={scope.mode} data-look={scope.look}>
        <div
          style="padding:1rem; background:var(--gradient-page); border:1px solid var(--color-border); border-radius:var(--radius-lg);"
        >
          <h4 style="margin:0 0 0.75rem; color:var(--color-text); font-size:0.85rem;">
            {scope.label}
          </h4>
          <div style="display:flex; gap:0.75rem; flex-wrap:wrap;">
            {#each tokens as token (token)}
              <ColorSwatch {token} />
            {/each}
          </div>
        </div>
      </div>
    {/each}
  </div>
{/snippet}

<Story name="Named ramp">
  {#snippet template()}{@render swatches(RAMP)}{/snippet}
</Story>

<Story name="Semantic tokens">
  {#snippet template()}{@render swatches(SEMANTIC)}{/snippet}
</Story>

<Story name="Kinds">
  {#snippet template()}{@render swatches(KINDS)}{/snippet}
</Story>
