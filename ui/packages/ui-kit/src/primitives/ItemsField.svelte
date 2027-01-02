<script lang="ts" generics="T">
  import { tick, type Snippet } from 'svelte';
  import type { FieldProps } from '../types';
  import Button from './Button.svelte';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value: T[];
    /** Makes the blank item that Add appends. */
    blank: () => T;
    /** The fields of one item, given its index in `value`. */
    children: Snippet<[number]>;
  }
  let { value = $bindable(), blank, children: fields, label, ...field }: Props = $props();

  let list = $state<HTMLElement>();

  async function add() {
    value = [...value, blank()];
    await tick();
    const added = [...(list?.querySelectorAll('.item') ?? [])].at(-1);
    added?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
  }

  async function remove(index: number) {
    value = value.filter((_, i) => i !== index);
    await tick();
    list?.querySelector<HTMLElement>('.items-add button')?.focus();
  }
</script>

<Field {...field} {label} group>
  {#snippet children({ disabled })}
    <div class="items" bind:this={list}>
      {#each value, i}
        <div class="item" role="group" aria-label={`${label} ${i + 1}`}>
          {@render fields(i)}
          <div>
            <Button {disabled} ariaLabel={`Remove ${label} ${i + 1}`} onclick={() => void remove(i)}
              >Remove</Button
            >
          </div>
        </div>
      {/each}
      <div class="items-add">
        <Button {disabled} ariaLabel={`Add to ${label}`} onclick={() => void add()}>Add</Button>
      </div>
    </div>
  {/snippet}
</Field>

<style>
  .items,
  .item {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .item {
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
  }
</style>
