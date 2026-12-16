<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    text,
    delay = 300,
    touchMs = 1500,
    placement = 'bottom',
    children,
  }: {
    text: string;
    delay?: number;
    touchMs?: number;
    placement?: 'bottom' | 'right';
    children: Snippet;
  } = $props();

  const id = `tooltip-${Math.random().toString(36).slice(2, 10)}`;
  let root: HTMLSpanElement | undefined = $state();
  let tip: HTMLSpanElement | undefined = $state();
  let visible = $state(false);
  let shift = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    const target = root?.querySelector<HTMLElement>('button, a, [tabindex]');
    if (!target) return;
    if (target.getAttribute('aria-label') === text) target.removeAttribute('aria-describedby');
    else target.setAttribute('aria-describedby', id);
  });

  $effect(() => {
    if (!visible || !tip || !text || placement !== 'bottom') return;
    shift = 0;
    const rect = tip.getBoundingClientRect();
    const gutter = 8;
    if (rect.left < gutter) shift = gutter - rect.left;
    else if (rect.right > window.innerWidth - gutter)
      shift = window.innerWidth - gutter - rect.right;
  });

  function show(after: number) {
    clearTimeout(timer);
    timer = setTimeout(() => (visible = true), after);
  }
  function hide() {
    clearTimeout(timer);
    visible = false;
  }
  function onKeydown(e: KeyboardEvent) {
    if (visible && e.key === 'Escape') hide();
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType !== 'touch') return;
    clearTimeout(timer);
    visible = true;
    timer = setTimeout(() => (visible = false), touchMs);
  }
</script>

<svelte:window onkeydown={onKeydown} />

<span
  class="tooltip-anchor"
  role="presentation"
  bind:this={root}
  onpointerenter={e => {
    if (e.pointerType !== 'touch') show(delay);
  }}
  onpointerleave={hide}
  onfocusin={() => {
    show(0);
  }}
  onfocusout={hide}
  onpointerup={onPointerUp}
>
  {@render children()}
  <span
    bind:this={tip}
    {id}
    role="tooltip"
    class="tooltip {placement}"
    class:visible
    style:--shift="{shift}px">{text}</span
  >
</span>

<style>
  .tooltip-anchor {
    position: relative;
    display: inline-flex;
  }
  .tooltip {
    position: absolute;
    top: calc(100% + 6px);
    left: 50%;
    z-index: var(--z-tooltip, 1000);
    padding: 4px 8px;
    border-radius: var(--radius-sm, 4px);
    background: var(--color-text);
    color: var(--color-bg);
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    white-space: nowrap;
    display: none;
    pointer-events: none;
    opacity: 0;
    transform: translate(calc(-50% + var(--shift)), -2px);
    transition:
      opacity 120ms ease,
      transform 120ms ease;
  }
  .tooltip::before {
    position: absolute;
    inset: -8px;
    content: '';
  }
  .tooltip.visible {
    display: block;
    opacity: 1;
    pointer-events: auto;
    transform: translate(calc(-50% + var(--shift)), 0);
  }
  @starting-style {
    .tooltip.visible {
      opacity: 0;
    }
  }
  .tooltip.right {
    top: 50%;
    left: calc(100% + 8px);
    transform: translate(-2px, -50%);
  }
  .tooltip.right.visible {
    transform: translate(0, -50%);
  }
  @media (prefers-reduced-motion: reduce) {
    .tooltip {
      transition: none;
    }
  }
</style>
