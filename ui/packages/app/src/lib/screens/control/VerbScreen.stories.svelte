<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import VerbScreen from './VerbScreen.svelte';
  import { list, wake } from './stories.fixtures';

  const base = {
    on: 'thor',
    allowed: true,
    value: { id: '0193a6f0-0000-7000-8000-000000000002' },
    fieldErrors: {},
    error: null,
    busy: false,
    result: null,
    preview: null,
    planError: null,
    applied: null,
  };

  const { Story } = defineMeta({
    title: 'Screens/Control/Verb',
    component: VerbScreen,
    args: {
      loadOptions: () => Promise.resolve([]),
      onChange: () => undefined,
      onSubmit: () => undefined,
      onConfirm: () => undefined,
      onClose: () => undefined,
    },
  });
</script>

<Story name="Form" args={{ view: { ...base, verb: wake } }} />
<Story
  name="Field error"
  args={{
    view: {
      ...base,
      verb: wake,
      value: {},
      fieldErrors: { id: 'missing field `id`' },
    },
  }}
/>
<Story
  name="Plan"
  args={{
    view: {
      ...base,
      verb: wake,
      preview: {
        kind: 'plan',
        plan: {
          dryRun: true,
          tool: 'system.power.wake',
          summary: 'Wake thor with a Wake-on-LAN packet',
          changes: [{ target: 'thor', action: 'wake', detail: null }],
          detailed: true,
          inputs: { id: '0193a6f0-0000-7000-8000-000000000002' },
          howToExecute: '',
        },
      },
    },
  }}
/>
<Story
  name="Read result"
  args={{ view: { ...base, verb: list, value: {}, result: { data: { total: 3 } } } }}
/>
<Story name="Role" args={{ view: { ...base, verb: wake, allowed: false } }} />
