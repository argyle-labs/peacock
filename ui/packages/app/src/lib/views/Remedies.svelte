<script lang="ts">
  import { KeyValueList } from '@peacock/ui-kit';
  import type { Remediation } from '$lib/client/types.gen';

  let { remedies }: { remedies: Remediation[] } = $props();

  const items = $derived(
    remedies.flatMap(remedy =>
      remedy.type === 'automatic'
        ? [{ label: 'orca can do this', value: remedy.tool }]
        : [
            { label: 'To do', value: remedy.reason },
            ...remedy.steps.map(step => ({
              label: step.title,
              value: [step.detail, step.host, step.command].filter(Boolean).join(' · '),
            })),
            ...(remedy.warning ? [{ label: 'Warning', value: remedy.warning }] : []),
          ],
    ),
  );
</script>

{#if items.length > 0}
  <KeyValueList items={items.map((item, i) => ({ ...item, key: String(i) }))} />
{/if}
