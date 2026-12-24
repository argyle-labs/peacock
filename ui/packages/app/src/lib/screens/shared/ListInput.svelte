<script lang="ts">
  import { Button } from '@peacock/ui-kit';

  let {
    label,
    values,
    onchange,
    invalid = false,
    describedby,
  }: {
    label: string;
    values: string[];
    onchange: (values: string[]) => void;
    invalid?: boolean;
    describedby?: string | undefined;
  } = $props();
</script>

<fieldset class="list" aria-describedby={describedby}>
  <legend>{label}</legend>
  {#each values as value, i (i)}
    <div class="entry">
      <input
        aria-label={`${label} ${String(i + 1)}`}
        aria-invalid={invalid ? 'true' : undefined}
        {value}
        spellcheck="false"
        autocomplete="off"
        oninput={e => {
          onchange(values.map((v, j) => (j === i ? e.currentTarget.value : v)));
        }}
      />
      <Button
        size="xs"
        variant="ghost"
        ariaLabel={`Remove ${label} ${String(i + 1)}`}
        onclick={() => {
          onchange(values.filter((_, j) => j !== i));
        }}>Remove</Button
      >
    </div>
  {/each}
  <Button
    size="xs"
    ariaLabel={`Add to ${label}`}
    onclick={() => {
      onchange([...values, '']);
    }}>Add</Button
  >
</fieldset>

<style>
  .list {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    font-size: var(--text-sm);
    padding: 0 0 var(--space-1);
  }
  .entry {
    display: flex;
    gap: var(--space-2);
    width: 100%;
  }
  input {
    flex: 1;
    font-family: var(--font-mono);
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-bg);
    color: var(--color-text);
  }
</style>
