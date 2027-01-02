<script lang="ts">
  import { KeyValueList } from '@peacock/ui-kit';
  import { formatValue } from './value';

  let { value }: { value: unknown } = $props();

  // The document does not describe what an action answers, so the answer's own keys name it.
  const items = $derived(
    typeof value === 'object' && value !== null
      ? Object.entries(value).map(([label, held]) => ({ label, value: formatValue(held, 'text') }))
      : [{ label: 'result', value: formatValue(value, 'text') }],
  );
</script>

<KeyValueList {items} />
