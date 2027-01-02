<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { FieldControl, FieldProps, Option } from '../types';
  import Button from './Button.svelte';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: string | null;
    /** What to call the chosen value while `options` does not hold it. */
    valueLabel?: string | undefined;
    /** What the last search found. */
    options: Option<string>[];
    /** Asks for the options that match; called with '' when the list opens. */
    onsearch: (text: string) => void;
    busy?: boolean;
    emptyText?: string;
    delay?: number;
  }
  let {
    value = $bindable(null),
    valueLabel,
    options,
    onsearch,
    busy = false,
    emptyText = 'Nothing found',
    delay = 250,
    label,
    ...field
  }: Props = $props();

  const id = $props.id();
  const listId = `${id}-options`;
  let open = $state(false);
  let active = $state(0);
  let chosen = $state.raw<Option<string> | null>(null);
  const name = $derived(
    [chosen].find(option => option?.value === value)?.label ?? valueLabel ?? value ?? '',
  );
  let text = $derived(name);
  let input = $state<HTMLInputElement>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  onDestroy(() => {
    clearTimeout(timer);
  });

  function show() {
    if (open) return;
    open = true;
    active = 0;
    onsearch('');
  }

  function close() {
    clearTimeout(timer);
    open = false;
    text = name;
  }

  function search() {
    open = true;
    active = 0;
    clearTimeout(timer);
    timer = setTimeout(() => {
      onsearch(text);
    }, delay);
  }

  function choose(option: Option<string> | undefined) {
    if (!option) return;
    chosen = option;
    value = option.value;
    close();
  }

  function clear() {
    value = null;
    close();
    input?.focus();
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' && open) active = Math.min(active + 1, options.length - 1);
    else if (e.key === 'ArrowDown') show();
    else if (e.key === 'ArrowUp' && open) active = Math.max(active - 1, 0);
    else if (e.key === 'Enter' && open) choose(options[active]);
    else if (e.key === 'Escape' && open) close();
    else return;
    e.preventDefault();
  }
</script>

<Field {...field} {label}>
  {#snippet children(control: FieldControl)}
    <div class="field-row">
      <input
        {...control}
        type="text"
        class="field-control"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && options.length > 0 ? `${listId}-${active}` : undefined}
        autocomplete="off"
        placeholder="Search"
        bind:this={input}
        bind:value={text}
        onfocus={show}
        onclick={show}
        oninput={search}
        onkeydown={handleKey}
        onblur={close}
      />
      {#if value !== null}
        <Button disabled={control.disabled} ariaLabel={`Clear ${label}`} onclick={clear}
          >Clear</Button
        >
      {/if}
    </div>
    <div class="options" class:open role="listbox" id={listId} aria-label={label}>
      {#each options as option, i (option.value)}
        <div
          class="option"
          role="option"
          id={`${listId}-${i}`}
          aria-selected={i === active}
          tabindex="-1"
          onpointerenter={() => (active = i)}
          onmousedown={e => {
            e.preventDefault();
            choose(option);
          }}
        >
          {option.label}
        </div>
      {/each}
    </div>
    <p class="note" role="status">
      {#if open && busy}Searching…{:else if open && options.length === 0}{emptyText}{/if}
    </p>
  {/snippet}
</Field>

<style>
  input::placeholder {
    color: var(--color-text-dim);
    opacity: 1;
  }
  .options {
    display: none;
    max-height: 14rem;
    overflow-y: auto;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
  }
  .options.open:not(:empty) {
    display: block;
  }
  .option {
    display: flex;
    align-items: center;
    min-height: max(32px, var(--tap-min));
    padding: var(--space-1) var(--space-2);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  .option[aria-selected='true'] {
    background: var(--color-surface-2);
  }
  .note {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .note:empty {
    display: none;
  }
</style>
