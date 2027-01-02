<script lang="ts">
  import { tick } from 'svelte';
  import type { FieldProps, Option } from '../types';
  import Button from './Button.svelte';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: string[];
    /** Limits every row to one of these. */
    options?: Option<string>[] | undefined;
    type?: 'text' | 'number';
    /** Error text per row, by index. */
    rowErrors?: (string | undefined)[];
  }
  let {
    value = $bindable([]),
    options,
    type = 'text',
    rowErrors = [],
    label,
    ...field
  }: Props = $props();

  let list = $state<HTMLElement>();

  async function focusRow(index: number) {
    await tick();
    const inputs = list?.querySelectorAll<HTMLElement>('input, select');
    (inputs?.[index] ?? list?.querySelector<HTMLElement>('.list-add button'))?.focus();
  }

  function edit(index: number, text: string) {
    value = value.map((old, at) => (at === index ? text : old));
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
              {#if options}
                <select
                  {...control}
                  class="field-control"
                  value={row}
                  onchange={e => {
                    edit(i, e.currentTarget.value);
                  }}
                >
                  <option value="" disabled hidden>Choose an option</option>
                  {#each options as option (option.value)}
                    <option value={option.value}>{option.label}</option>
                  {/each}
                </select>
              {:else}
                <input
                  {...control}
                  {type}
                  step={type === 'number' ? 'any' : undefined}
                  class="field-control"
                  value={row}
                  oninput={e => {
                    edit(i, e.currentTarget.value);
                  }}
                />
              {/if}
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
