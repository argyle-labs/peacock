<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Tone } from '../types';
  import { toneColors } from '../utils/tone';

  interface Props {
    tone?: Tone;
    title: string;
    description?: string | undefined;
    actions?: Snippet;
  }
  let { tone = 'neutral', title, description, actions }: Props = $props();

  const marks: Partial<Record<Tone, { glyph: string; name: string }>> = {
    success: { glyph: '✓', name: 'Success' },
    warning: { glyph: '!', name: 'Warning' },
    error: { glyph: '✕', name: 'Error' },
    info: { glyph: 'i', name: 'Information' },
  };
  const mark = $derived(marks[tone]);
</script>

<div class="notice" style="--notice-color: {toneColors[tone]}">
  {#if mark}
    <span class="notice-mark" aria-hidden="true">{mark.glyph}</span>
  {/if}
  <div class="notice-body">
    <p class="notice-title">
      {#if mark}<span class="visually-hidden">{mark.name}:</span>{/if}
      {title}
    </p>
    {#if description}<p class="notice-description">{description}</p>{/if}
    {#if actions}<div class="notice-actions">{@render actions()}</div>{/if}
  </div>
</div>

<style>
  .notice {
    display: flex;
    gap: var(--space-3);
    padding: var(--space-3);
    background: color-mix(in srgb, var(--notice-color) 10%, var(--color-surface));
    border: 1px solid color-mix(in srgb, var(--notice-color) 40%, transparent);
    border-radius: var(--radius-md);
    color: var(--color-text);
    font-size: var(--text-sm);
  }
  .notice-mark {
    flex-shrink: 0;
    color: var(--notice-color);
    font-weight: var(--weight-bold);
  }
  .notice-body {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
  }
  .notice-title {
    position: relative;
    font-weight: var(--weight-semibold);
  }
  .notice-description {
    color: var(--color-text-muted);
  }
  .notice-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
</style>
