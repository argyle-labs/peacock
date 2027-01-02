<script lang="ts" generics="T extends object">
  import type { Snippet } from 'svelte';
  import type { FieldProps } from '../types';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value: T;
    children: Snippet<[T]>;
  }
  let { value = $bindable(), children: fields, ...field }: Props = $props();
</script>

<Field {...field} group>
  <div class="object">{@render fields(value)}</div>
</Field>

<style>
  .object {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding-left: var(--space-3);
    border-left: 1px solid var(--color-border);
  }
</style>
