<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import HealthBadge from '../HealthBadge.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/HealthBadge',
    component: HealthBadge,
    tags: ['autodocs'],
    argTypes: { health: { control: 'select', options: ['ok', 'warn', 'critical', 'unknown'] } },
    args: { health: 'warn' },
  });
</script>

<Story name="Default" />
