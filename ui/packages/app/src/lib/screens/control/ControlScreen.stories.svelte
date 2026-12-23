<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ControlScreen from './ControlScreen.svelte';
  import { list, wake } from './stories.fixtures';

  const groups = [
    {
      name: 'System',
      items: [
        { verb: list, href: '#' },
        { verb: wake, href: '#' },
      ],
    },
  ];

  const { Story } = defineMeta({
    title: 'Screens/Control/Control everything',
    component: ControlScreen,
    args: { onQuery: () => undefined },
  });
</script>

<Story
  name="Catalog"
  args={{
    view: {
      title: 'Control',
      subtitle: 'Every verb in orca 0.2.9 you can run',
      query: '',
      count: 2,
      groups,
      loading: false,
      error: null,
    },
  }}
/>
<Story
  name="On a system"
  args={{
    view: {
      title: 'Everything you can do here',
      subtitle: 'System · thor',
      query: '',
      count: 2,
      groups,
      loading: false,
      error: null,
    },
  }}
/>
<Story
  name="No match"
  args={{
    view: {
      title: 'Control',
      subtitle: null,
      query: 'zzz',
      count: 0,
      groups: [],
      loading: false,
      error: null,
    },
  }}
/>
