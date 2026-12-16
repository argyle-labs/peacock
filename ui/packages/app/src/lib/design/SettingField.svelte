<script lang="ts">
  import { Button } from '@peacock/ui-kit';
  import type { Setting } from './types';

  let { setting, onsave }: { setting: Setting; onsave: (value: string) => void } = $props();

  let editing = $state(false);
  let draft = $state('');

  function start() {
    draft = setting.value;
    editing = true;
  }

  function save() {
    onsave(draft);
    editing = false;
  }
</script>

<li>
  <span class="label">{setting.label}</span>
  {#if editing}
    <input class="grow" aria-label={setting.label} bind:value={draft} />
    <Button size="sm" variant="primary" onclick={save}>Save</Button>
    <Button size="sm" variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
  {:else}
    <span class="grow value">{setting.value}</span>
    <Button size="sm" variant="ghost" onclick={start}>Edit</Button>
  {/if}
</li>

<style>
  .label {
    flex: 0 0 10rem;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  input {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }
</style>
