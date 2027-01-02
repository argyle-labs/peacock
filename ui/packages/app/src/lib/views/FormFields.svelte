<script lang="ts">
  import {
    DateTimeField,
    ItemsField,
    ListField,
    NumberField,
    ObjectField,
    SecretField,
    SelectField,
    TextField,
    ToggleField,
  } from '@peacock/ui-kit';
  import type { ViewField, ViewsDocument } from './document';
  import { isFreeForm, problemAt, startingValues, type Problems, type Values } from './form';
  import FormFields from './FormFields.svelte';
  import ReferenceField from './ReferenceField.svelte';

  interface Props {
    document: ViewsDocument;
    fields: ViewField[];
    values: Values;
    problems: Problems;
    prefix?: string;
  }
  let { document, fields, values = $bindable(), problems, prefix = '' }: Props = $props();

  const yesOrNo = [
    { value: 'true', label: 'Yes' },
    { value: 'false', label: 'No' },
  ];

  const choices = (field: ViewField) =>
    (field.constraints.options ?? []).map(value => ({ value, label: value }));

  function common(field: ViewField) {
    return {
      label: field.title,
      required: field.required,
      description: field.description ?? undefined,
      error: problemAt(problems, field, prefix + field.key),
    };
  }
</script>

{#each fields as field (field.key)}
  {@const key = field.key}
  {@const inner = field.fields ?? []}
  {#if isFreeForm(field)}
    <TextField
      {...common(field)}
      description={[field.description, 'Written as JSON.'].filter(Boolean).join(' ')}
      multiline
      bind:value={() => values[key] as string, next => (values[key] = next)}
    />
  {:else if field.widget === 'object'}
    <ObjectField
      {...common(field)}
      bind:value={() => values[key] as Values, next => (values[key] = next)}
    >
      <FormFields
        {document}
        fields={inner}
        bind:values={() => values[key] as Values, next => (values[key] = next)}
        {problems}
        prefix="{prefix}{key}."
      />
    </ObjectField>
  {:else if field.widget === 'list' && inner.length > 0}
    {@const items = values[key] as Values[]}
    <ItemsField
      {...common(field)}
      blank={() => startingValues(inner)}
      bind:value={() => items, next => (values[key] = next)}
    >
      {#snippet children(i: number)}
        <FormFields
          {document}
          fields={inner}
          bind:values={() => items[i] ?? {}, next => (items[i] = next)}
          {problems}
          prefix="{prefix}{key}.{i}."
        />
      {/snippet}
    </ItemsField>
  {:else if field.widget === 'list'}
    <ListField
      {...common(field)}
      type={field.item === 'number' ? 'number' : 'text'}
      options={field.item === 'select' ? choices(field) : undefined}
      bind:value={() => values[key] as string[], next => (values[key] = next)}
    />
  {:else if field.reference}
    <ReferenceField
      {...common(field)}
      {document}
      resource={field.reference}
      bind:value={() => values[key] as string | null, next => (values[key] = next)}
    />
  {:else if field.widget === 'toggle' && typeof values[key] === 'boolean'}
    <ToggleField
      {...common(field)}
      bind:value={() => values[key] as boolean, next => (values[key] = next)}
    />
  {:else if field.widget === 'toggle'}
    <SelectField
      {...common(field)}
      options={yesOrNo}
      emptyLabel="Not set"
      bind:value={
        () => null as string | null, next => (values[key] = next === null ? null : next === 'true')
      }
    />
  {:else if field.widget === 'select'}
    <SelectField
      {...common(field)}
      options={choices(field)}
      emptyLabel="Not set"
      bind:value={() => values[key] as string | null, next => (values[key] = next)}
    />
  {:else if field.widget === 'number' || field.widget === 'bytes'}
    <NumberField
      {...common(field)}
      min={field.constraints.minimum ?? undefined}
      max={field.constraints.maximum ?? undefined}
      bind:value={() => values[key] as number | null, next => (values[key] = next)}
    />
  {:else if field.widget === 'timestamp'}
    <DateTimeField
      {...common(field)}
      bind:value={() => values[key] as string | null, next => (values[key] = next)}
    />
  {:else if field.widget === 'secret'}
    <SecretField
      {...common(field)}
      bind:value={() => values[key] as string, next => (values[key] = next)}
    />
  {:else}
    <TextField
      {...common(field)}
      bind:value={() => values[key] as string, next => (values[key] = next)}
    />
  {/if}
{/each}
