<script lang="ts">
  import { Button, EmptyState, Notice } from '@peacock/ui-kit';
  import type { Answer } from './read';

  interface Props {
    answer: Exclude<Answer<unknown>, { kind: 'ok' }>;
    onretry: () => void;
  }
  let { answer, onretry }: Props = $props();
</script>

{#if answer.kind === 'failed'}
  <div role="alert">
    <Notice tone="error" title="orca could not answer" description={answer.message}>
      {#snippet actions()}<Button onclick={onretry}>Try again</Button>{/snippet}
    </Notice>
  </div>
{:else if answer.kind === 'forbidden'}
  <EmptyState
    title="You do not have access to this page"
    description="Ask an admin for the role it needs."
  />
{:else}
  <EmptyState title="Not found" description="It may have been removed, or the address is wrong." />
{/if}
