<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import PickerField from '../PickerField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/PickerField',
    component: PickerField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      label: 'Shelf',
      options: [
        { value: 's1', label: 'By the window' },
        { value: 's2', label: 'In the hall' },
      ],
      onsearch: () => undefined,
    },
  });
</script>

<Story name="Default" />
<Story name="Chosen" args={{ value: 's9', valueLabel: 'In the attic' }} />
<Story name="Error" args={{ required: true, error: 'Required.' }} />
<Story name="Disabled" args={{ disabled: true, value: 's1', valueLabel: 'By the window' }} />
