<script lang="ts">
  import { onDestroy } from 'svelte';
  import Field from './Field.svelte';
  import IconButton from './IconButton.svelte';
  import SearchIcon from './icons/SearchIcon.svelte';

  interface Props {
    /** The settled query: it follows typing after `delay`, and clears at once. */
    value?: string;
    label: string;
    placeholder?: string | undefined;
    delay?: number;
    disabled?: boolean | undefined;
    onchange?: (value: string) => void;
  }
  let {
    value = $bindable(''),
    label,
    placeholder,
    delay = 250,
    disabled = false,
    onchange,
  }: Props = $props();

  let text = $derived(value);
  let input = $state<HTMLInputElement>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  function settle() {
    clearTimeout(timer);
    if (text === value) return;
    value = text;
    onchange?.(value);
  }

  function handleInput() {
    clearTimeout(timer);
    timer = setTimeout(settle, delay);
  }

  function clear() {
    text = '';
    settle();
    input?.focus();
  }

  onDestroy(() => {
    clearTimeout(timer);
  });
</script>

<Field {label} {disabled} hideLabel>
  {#snippet children(control)}
    <div class="search">
      <span class="search-icon"><SearchIcon /></span>
      <input
        {...control}
        type="search"
        class="field-control"
        {placeholder}
        bind:this={input}
        bind:value={text}
        oninput={handleInput}
      />
      {#if text && !disabled}
        <IconButton title="Clear search" onclick={clear}>✕</IconButton>
      {/if}
    </div>
  {/snippet}
</Field>

<style>
  .search {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .search-icon {
    display: inline-flex;
    color: var(--color-text-dim);
  }
  .search input::placeholder {
    color: var(--color-text-dim);
    opacity: 1;
  }
  .search input::-webkit-search-cancel-button {
    display: none;
  }
</style>
