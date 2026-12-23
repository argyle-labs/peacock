<script lang="ts">
  import { Button } from '@peacock/ui-kit';
  import type { Field } from '$lib/control/catalog';
  import { asList, asRecord, asText, describeDefault } from '$lib/control/form';
  import type { EntityOption } from '$lib/control/entities';
  import FieldEditor from './FieldEditor.svelte';

  interface Props {
    id: string;
    label: string;
    field: Field;
    value: unknown;
    required?: boolean;
    description?: string | null;
    defaultValue?: unknown;
    error?: string | null;
    loadOptions: (entity: string) => Promise<EntityOption[]>;
    onchange: (value: unknown) => void;
  }

  let {
    id,
    label,
    field,
    value,
    required = false,
    description = null,
    defaultValue,
    error = null,
    loadOptions,
    onchange,
  }: Props = $props();

  let options = $state<EntityOption[]>([]);
  let loaded = $state(false);
  let jsonText = $state('');
  let jsonError = $state<string | null>(null);
  let variant = $state(0);

  const fallback = $derived(describeDefault(defaultValue));
  const hintId = $derived(`${id}-hint`);

  function loadOnce(entity: string) {
    if (loaded) return;
    loaded = true;
    void loadOptions(entity).then(list => (options = list));
  }

  function setText(raw: string) {
    onchange(raw === '' ? undefined : raw);
  }

  function setNumber(raw: string) {
    onchange(raw === '' ? undefined : Number(raw));
  }

  function setJson(raw: string) {
    jsonText = raw;
    if (raw.trim() === '') {
      jsonError = null;
      onchange(undefined);
      return;
    }
    try {
      onchange(JSON.parse(raw));
      jsonError = null;
    } catch {
      jsonError = 'Enter valid JSON';
      onchange(undefined);
    }
  }

  function choiceIndex(): string {
    if (field.kind !== 'choice') return '';
    const i = field.options.findIndex(o => o.value === value);
    return i < 0 ? '' : String(i);
  }

  function setChoice(raw: string) {
    if (field.kind !== 'choice') return;
    onchange(raw === '' ? undefined : field.options[Number(raw)]?.value);
  }

  function boolChoice(): string {
    return value === true ? 'true' : value === false ? 'false' : '';
  }

  function setItem(index: number, item: unknown) {
    const list = [...asList(value)];
    list[index] = item;
    onchange(list);
  }

  function removeItem(index: number) {
    const list = asList(value).filter((_, i) => i !== index);
    onchange(list.length ? list : undefined);
  }

  function without(key: string): Record<string, unknown> {
    return Object.fromEntries(Object.entries(asRecord(value)).filter(([k]) => k !== key));
  }

  function setProp(name: string, item: unknown) {
    const next = item === undefined ? without(name) : { ...asRecord(value), [name]: item };
    onchange(Object.keys(next).length ? next : undefined);
  }

  function renameKey(from: string, to: string) {
    const entries = Object.entries(asRecord(value)).map(([k, v]) => [k === from ? to : k, v]);
    onchange(Object.fromEntries(entries));
  }

  function removeKey(key: string) {
    const next = without(key);
    onchange(Object.keys(next).length ? next : undefined);
  }

  function addKey() {
    const record = asRecord(value);
    let key = 'key';
    for (let n = 2; key in record; n++) key = `key${String(n)}`;
    onchange({ ...record, [key]: undefined });
  }
</script>

{#snippet head()}
  <span class="label">
    {label}{#if required}<span class="req" aria-hidden="true"> *</span>{/if}
  </span>
{/snippet}

{#snippet hint()}
  {#if description !== null || fallback !== null}
    <span class="hint" id={hintId}>
      {description ?? ''}{#if fallback}{description ? ' · ' : ''}Default: {fallback}{/if}
    </span>
  {/if}
  {#if error}<span class="error" role="alert">{error}</span>{/if}
{/snippet}

{#if field.kind === 'record'}
  <fieldset class="group">
    <legend>{@render head()}</legend>
    {@render hint()}
    {#each field.props as prop (prop.name)}
      <FieldEditor
        id={`${id}.${prop.name}`}
        label={prop.label}
        field={prop.field}
        value={asRecord(value)[prop.name]}
        required={prop.required}
        description={prop.description}
        defaultValue={prop.defaultValue}
        {loadOptions}
        onchange={v => {
          setProp(prop.name, v);
        }}
      />
    {/each}
  </fieldset>
{:else if field.kind === 'list'}
  {@const item = field.item}
  <fieldset class="group">
    <legend>{@render head()}</legend>
    {@render hint()}
    {#each asList(value) as entry, i (i)}
      <div class="row">
        <FieldEditor
          id={`${id}.${String(i)}`}
          label={`${label} ${String(i + 1)}`}
          field={item}
          value={entry}
          {loadOptions}
          onchange={v => {
            setItem(i, v);
          }}
        />
        <Button
          size="xs"
          variant="ghost"
          onclick={() => {
            removeItem(i);
          }}>Remove</Button
        >
      </div>
    {/each}
    <div>
      <Button
        size="xs"
        onclick={() => {
          onchange([...asList(value), undefined]);
        }}>Add</Button
      >
    </div>
  </fieldset>
{:else if field.kind === 'map'}
  {@const item = field.value}
  <fieldset class="group">
    <legend>{@render head()}</legend>
    {@render hint()}
    {#each Object.entries(asRecord(value)) as [key, entry] (key)}
      <div class="row">
        <label class="field">
          <span class="label">Key</span>
          <input
            value={key}
            onchange={e => {
              renameKey(key, e.currentTarget.value);
            }}
          />
        </label>
        <FieldEditor
          id={`${id}.${key}`}
          label="Value"
          field={item}
          value={entry}
          {loadOptions}
          onchange={(v: unknown) => {
            onchange({ ...asRecord(value), [key]: v });
          }}
        />
        <Button
          size="xs"
          variant="ghost"
          onclick={() => {
            removeKey(key);
          }}>Remove</Button
        >
      </div>
    {/each}
    <div><Button size="xs" onclick={addKey}>Add entry</Button></div>
  </fieldset>
{:else if field.kind === 'variants'}
  {@const chosen = field.variants[variant]}
  <fieldset class="group">
    <legend>{@render head()}</legend>
    {@render hint()}
    <label class="field">
      <span class="label">Kind</span>
      <select
        value={String(variant)}
        onchange={e => {
          variant = Number(e.currentTarget.value);
          onchange(undefined);
        }}
      >
        {#each field.variants as v, i (i)}
          <option value={String(i)}>{v.label}</option>
        {/each}
      </select>
    </label>
    {#if chosen}
      <FieldEditor
        id={`${id}.${String(variant)}`}
        label={chosen.label}
        field={chosen.field}
        {value}
        {loadOptions}
        {onchange}
      />
    {/if}
  </fieldset>
{:else}
  <label class="field" for={id}>
    {@render head()}
    {#if field.kind === 'text'}
      <input
        {id}
        type={field.masked ? 'password' : 'text'}
        autocomplete={field.masked ? 'new-password' : 'off'}
        spellcheck="false"
        placeholder={field.format === 'uuid' ? 'UUID' : undefined}
        value={asText(value)}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={hintId}
        oninput={e => {
          setText(e.currentTarget.value);
        }}
      />
    {:else if field.kind === 'number'}
      <input
        {id}
        type="number"
        step={field.integer ? 1 : 'any'}
        min={field.minimum ?? undefined}
        max={field.maximum ?? undefined}
        value={asText(value)}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={hintId}
        oninput={e => {
          setNumber(e.currentTarget.value);
        }}
      />
    {:else if field.kind === 'boolean'}
      {#if required}
        <input
          {id}
          type="checkbox"
          class="check"
          checked={value === true}
          aria-describedby={hintId}
          onchange={e => {
            onchange(e.currentTarget.checked);
          }}
        />
      {:else}
        <select
          {id}
          value={boolChoice()}
          aria-describedby={hintId}
          onchange={e => {
            onchange(e.currentTarget.value === '' ? undefined : e.currentTarget.value === 'true');
          }}
        >
          <option value="">Default</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      {/if}
    {:else if field.kind === 'choice'}
      <select
        {id}
        value={choiceIndex()}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={hintId}
        onchange={e => {
          setChoice(e.currentTarget.value);
        }}
      >
        <option value="">{required ? 'Choose…' : 'Default'}</option>
        {#each field.options as option, i (i)}
          <option value={String(i)} title={option.description ?? undefined}>{option.label}</option>
        {/each}
      </select>
    {:else if field.kind === 'ref'}
      {@const entity = field.entity}
      <input
        {id}
        list={`${id}-options`}
        autocomplete="off"
        spellcheck="false"
        value={asText(value)}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={hintId}
        onfocus={() => {
          loadOnce(entity);
        }}
        oninput={e => {
          setText(e.currentTarget.value);
        }}
      />
      <datalist id={`${id}-options`}>
        {#each options as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </datalist>
    {:else}
      <textarea
        {id}
        rows="4"
        spellcheck="false"
        value={jsonText}
        aria-invalid={error || jsonError ? 'true' : undefined}
        aria-describedby={hintId}
        oninput={e => {
          setJson(e.currentTarget.value);
        }}></textarea>
      {#if jsonError}<span class="error" role="alert">{jsonError}</span>{/if}
    {/if}
    {@render hint()}
  </label>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    flex: 1;
  }
  .group {
    margin: 0;
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  legend {
    padding: 0 var(--space-1);
  }
  .row {
    display: flex;
    gap: var(--space-2);
    align-items: flex-end;
  }
  .label {
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-text);
  }
  .req {
    color: var(--color-error);
  }
  .hint {
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  .error {
    font-size: var(--text-xs);
    color: var(--color-error);
  }
  input:not(.check),
  select,
  textarea {
    font: inherit;
    font-size: var(--text-sm);
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-bg);
    color: var(--color-text);
    min-width: 0;
  }
  textarea {
    font-family: var(--font-mono);
  }
  [aria-invalid='true'] {
    border-color: var(--color-error);
  }
  .check {
    width: 18px;
    height: 18px;
  }
</style>
