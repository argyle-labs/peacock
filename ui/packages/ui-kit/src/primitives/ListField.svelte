<script lang="ts">
  import { tick } from 'svelte';
  import type { FieldProps } from '../types';
  import Button from './Button.svelte';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: string[];
    /** Error text per row, by index. */
    rowErrors?: (string | undefined)[];
  }
  let { value = $bindable([]), rowErrors = [], label, ...field }: Props = $props();

  let list = $state<HTMLElement>();

  async function focusRow(index: number) {
    await tick();
    const inputs = list?.querySelectorAll('input');
    (inputs?.[index] ?? list?.querySelector<HTMLElement>('.list-add button'))?.focus();
  }

  async function add() {
    value = [...value, ''];
    await focusRow(value.length - 1);
  }

  async function remove(index: number) {
    value = value.filter((_, i) => i !== index);
    await focusRow(Math.min(index, value.length - 1));
  }
</script>

<Field {...field} {label} group>
  {#snippet children({ disabled })}
    <div class="list" bind:this={list}>
      {#each value as row, i (i)}
        {@const rowLabel = `${label} ${i + 1}`}
        <Field label={rowLabel} hideLabel error={rowErrors[i]} {disabled}>
          {#snippet children(control)}
            <div class="field-row">
              <input
                {...control}
                type="text"
                class="field-control"
                bind:value={
                  () => row, next => (value = value.map((old, at) => (at === i ? next : old)))
                }
              />
              <Button {disabled} ariaLabel={`Remove ${rowLabel}`} onclick={() => void remove(i)}
                >Remove</Button
              >
            </div>
          {/snippet}
        </Field>
      {/each}
      <div class="list-add">
        <Button {disabled} ariaLabel={`Add to ${label}`} onclick={() => void add()}>Add</Button>
      </div>
    </div>
  {/snippet}
</Field>

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
</style>
