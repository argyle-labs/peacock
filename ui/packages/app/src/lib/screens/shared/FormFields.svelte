<script lang="ts">
  import { ToggleSwitch } from '@peacock/ui-kit';
  import type { ActionValues, FieldValue, FormField } from '$lib/proposed/plan';
  import type { Problem } from '$lib/stores/actionFlow.svelte';
  import { plain, privacyOn } from '$lib/stores/privacy.svelte';
  import ListInput from './ListInput.svelte';
  import Txt from './Txt.svelte';

  let {
    fields,
    values,
    problem,
    onchange,
  }: {
    fields: FormField[];
    values: ActionValues;
    problem: Problem | null;
    onchange: (id: string, value: FieldValue) => void;
  } = $props();

  const uid = $props.id();

  const text = (value: FieldValue | undefined) =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  const list = (value: FieldValue | undefined) => (Array.isArray(value) ? value : []);
  const errorOf = (field: FormField) => (problem?.field === field.id ? problem.message : null);
  const describedBy = (field: FormField) =>
    [field.help ? `${uid}-${field.id}-help` : '', errorOf(field) ? `${uid}-${field.id}-error` : '']
      .filter(Boolean)
      .join(' ') || undefined;
</script>

{#each fields as field (field.id)}
  {@const error = errorOf(field)}
  <div class="field">
    {#if field.kind === 'toggle'}
      <span class="toggle">
        <ToggleSwitch
          checked={values[field.id] === true}
          ariaLabel={field.label}
          onchange={() => {
            onchange(field.id, values[field.id] !== true);
          }}
        />
        <span>{field.label}</span>
      </span>
    {:else if field.kind === 'list'}
      <ListInput
        label={field.label}
        values={list(values[field.id])}
        invalid={error !== null}
        describedby={describedBy(field)}
        onchange={(next: string[]) => {
          onchange(field.id, next);
        }}
      />
    {:else if field.kind === 'select'}
      <label class="sn-field">
        {field.label}
        <select
          value={text(values[field.id])}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(field)}
          required={field.required}
          onchange={e => {
            onchange(field.id, e.currentTarget.value);
          }}
        >
          {#if !field.required || text(values[field.id]) === ''}
            <option value="" disabled={field.required}>Choose {field.label.toLowerCase()}</option>
          {/if}
          {#each field.options as option (option.value)}
            <option value={option.value}>{plain(option.label)}</option>
          {/each}
        </select>
      </label>
    {:else}
      <label class="sn-field">
        {field.label}
        <input
          type={field.kind === 'number'
            ? 'number'
            : field.masked && privacyOn()
              ? 'password'
              : 'text'}
          value={text(values[field.id])}
          required={field.required}
          spellcheck="false"
          autocomplete="off"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(field)}
          oninput={e => {
            const raw = e.currentTarget.value;
            onchange(field.id, field.kind === 'number' && raw !== '' ? Number(raw) : raw);
          }}
        />
      </label>
    {/if}
    {#if field.help}<p class="help" id={`${uid}-${field.id}-help`}>
        <Txt value={field.help} />
      </p>{/if}
    {#if error}<p class="sn-error" role="alert" id={`${uid}-${field.id}-error`}>{error}</p>{/if}
  </div>
{/each}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
  .help {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
</style>
