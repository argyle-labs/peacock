<script lang="ts">
  import { Button, ToggleSwitch } from '@peacock/ui-kit';
  import type {
    ActionValues,
    FieldCell,
    FieldProblem,
    FieldRow,
    FieldValue,
    FormField,
  } from '$lib/proposed/plan';
  import FormFields from './FormFields.svelte';
  import { plain, privacyOn } from '$lib/stores/privacy.svelte';
  import ListInput from './ListInput.svelte';
  import Txt from './Txt.svelte';

  let {
    fields,
    values,
    problems,
    onchange,
  }: {
    fields: FormField[];
    values: ActionValues;
    problems: FieldProblem[];
    onchange: (id: string, value: FieldValue, refresh: boolean) => void;
  } = $props();

  const uid = $props.id();

  const text = (value: FieldValue | undefined) =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  const list = (value: FieldValue | undefined): string[] =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  const rows = (value: FieldValue | undefined): FieldRow[] =>
    Array.isArray(value) ? value.filter((v): v is FieldRow => typeof v === 'object') : [];
  const cell = (value: FieldValue): FieldCell | null =>
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? value
      : null;
  const defaults = (field: FormField): FieldRow =>
    Object.fromEntries(
      field.columns.flatMap(column => {
        const value = cell(column.value);
        return value === null ? [] : [[column.id, value]];
      }),
    );
  const set = (field: FormField, value: FieldValue) => {
    onchange(field.id, value, field.behaviors.includes('refresh'));
  };
  const errorOf = (field: FormField) => problems.find(p => p.field === field.id)?.message ?? null;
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
            set(field, values[field.id] !== true);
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
          set(field, next);
        }}
      />
    {:else if field.kind === 'choice'}
      <fieldset class="choices" aria-describedby={describedBy(field)}>
        <legend>{field.label}</legend>
        {#each field.options as option (option.value)}
          <label class="choice">
            <input
              type="radio"
              name={`${uid}-${field.id}`}
              checked={text(values[field.id]) === option.value}
              disabled={!option.available}
              onchange={() => {
                set(field, option.value);
              }}
            />
            <span class="sn-strong"><Txt value={option.label} /></span>
            {#if option.summary}<span class="sn-dim"><Txt value={option.summary} /></span>{/if}
            {#if option.reason}<span class="sn-dim"><Txt value={option.reason} /></span>{/if}
          </label>
        {/each}
      </fieldset>
    {:else if field.kind === 'rows'}
      <fieldset class="rows" aria-describedby={describedBy(field)}>
        <legend>{field.label}</legend>
        {#each rows(values[field.id]) as row, i (i)}
          <div class="sn-form row">
            <FormFields
              fields={field.columns}
              values={row}
              problems={[]}
              onchange={(id: string, value: FieldValue) => {
                const next = cell(value);
                if (next === null) return;
                set(
                  field,
                  rows(values[field.id]).map((r, j) => (j === i ? { ...r, [id]: next } : r)),
                );
              }}
            />
            <Button
              size="xs"
              variant="ghost"
              ariaLabel={`Remove ${field.label.toLowerCase()} ${String(i + 1)}`}
              onclick={() => {
                set(
                  field,
                  rows(values[field.id]).filter((_, j) => j !== i),
                );
              }}>Remove</Button
            >
          </div>
        {/each}
        <Button
          size="sm"
          onclick={() => {
            set(field, [...rows(values[field.id]), defaults(field)]);
          }}>Add {field.label.toLowerCase()}</Button
        >
      </fieldset>
    {:else if field.kind === 'select'}
      <label class="sn-field">
        {field.label}
        <select
          value={text(values[field.id])}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(field)}
          required={field.required}
          onchange={e => {
            set(field, e.currentTarget.value);
          }}
        >
          {#if !field.required || text(values[field.id]) === ''}
            <option value="" disabled={field.required}>Choose {field.label.toLowerCase()}</option>
          {/if}
          {#each field.options as option (option.value)}
            <option value={option.value} disabled={!option.available}
              >{plain(option.label)}{option.summary ? ` · ${plain(option.summary)}` : ''}</option
            >
          {/each}
        </select>
      </label>
    {:else}
      <label class="sn-field">
        {field.label}
        <input
          type={field.kind === 'number'
            ? 'number'
            : field.kind === 'secret' || (field.behaviors.includes('masked') && privacyOn())
              ? 'password'
              : 'text'}
          value={text(values[field.id])}
          required={field.required}
          spellcheck="false"
          autocomplete={field.kind === 'secret' ? 'new-password' : 'off'}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(field)}
          oninput={e => {
            const raw = e.currentTarget.value;
            set(field, field.kind === 'number' && raw !== '' ? Number(raw) : raw);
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
  .choices,
  .rows {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    font-size: var(--text-sm);
    padding-bottom: var(--space-1);
  }
  .choice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .row {
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
  }
  .help {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
</style>
