<script lang="ts">
  import { Spinner } from '@peacock/ui-kit';
  import type { Snippet } from 'svelte';
  import AnswerNotice from './AnswerNotice.svelte';
  import type { ViewsDocument } from './document';
  import { loadViews, viewsAnswer } from './store.svelte';

  let { children }: { children: Snippet<[ViewsDocument]> } = $props();

  const answer = $derived(viewsAnswer());
</script>

<div class="page">
  {#if !answer}
    <Spinner size={24} />
  {:else if answer.kind !== 'ok'}
    <AnswerNotice {answer} onretry={loadViews} />
  {:else}
    {@render children(answer.data)}
  {/if}
</div>
