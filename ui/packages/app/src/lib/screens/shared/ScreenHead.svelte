<script lang="ts">
  import { PageHead } from '@peacock/ui-kit';
  import type { Snippet } from 'svelte';
  import type { HealthLevel, Text } from '$lib/proposed/plan';
  import Txt from './Txt.svelte';

  let {
    title: titleText,
    subtitle: subtitleText = null,
    health,
    headline: headlineText,
    attention = 0,
    actions,
  }: {
    title: Text;
    subtitle?: Text | null;
    health: HealthLevel;
    headline: Text;
    attention?: number;
    actions?: Snippet | undefined;
  } = $props();
</script>

{#snippet subtitle()}{#if subtitleText}<Txt value={subtitleText} />{/if}{/snippet}

<PageHead
  {health}
  headlineHref={attention ? '#attention' : null}
  subtitle={subtitleText ? subtitle : undefined}
  {actions}
>
  {#snippet title()}<Txt value={titleText} />{/snippet}
  {#snippet headline()}<Txt value={headlineText} />{/snippet}
</PageHead>
