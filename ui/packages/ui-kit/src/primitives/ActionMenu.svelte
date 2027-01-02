<script lang="ts">
  import Button from './Button.svelte';
  import ChevronDownIcon from './icons/ChevronDownIcon.svelte';
  import Popover from './Popover.svelte';

  interface Props {
    label: string;
    actions: { key: string; label: string }[];
    onselect: (key: string) => void;
  }
  let { label, actions, onselect }: Props = $props();

  let open = $state(false);
</script>

<Popover bind:open ariaLabel={label} width={260}>
  {#snippet trigger()}
    <Button ariaHaspopup="dialog" ariaExpanded={open} onclick={() => (open = !open)}>
      {label}
      <ChevronDownIcon />
    </Button>
  {/snippet}
  <ul>
    {#each actions as action (action.key)}
      <li>
        <button
          type="button"
          onclick={() => {
            open = false;
            onselect(action.key);
          }}>{action.label}</button
        >
      </li>
    {/each}
  </ul>
</Popover>

<style>
  ul {
    max-height: 60vh;
    margin: 0;
    padding: var(--space-1);
    overflow-y: auto;
    list-style: none;
  }
  button {
    width: 100%;
    min-height: max(36px, var(--tap-min));
    padding: var(--space-1) var(--space-3);
    background: none;
    border: none;
    border-radius: var(--radius-sm);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
  }
  button:hover {
    background: var(--color-surface-2);
  }
  button:focus-visible {
    outline-offset: -2px;
  }
</style>
