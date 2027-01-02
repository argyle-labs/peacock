<script lang="ts">
  import type { Snippet } from 'svelte';
  import Notice from './Notice.svelte';
  import Spinner from './Spinner.svelte';

  interface Props {
    /** Runs once at a time: submits are ignored while `busy` or while the returned promise is pending. */
    onsubmit: () => void | Promise<void>;
    ariaLabel?: string | undefined;
    busy?: boolean | undefined;
    error?: string | undefined;
    /** Turns the browser's own checks off, for a form that checks its fields itself. */
    novalidate?: boolean;
    children: Snippet;
    /** Actions row; receives whether a submit is running. */
    footer?: Snippet<[boolean]>;
  }
  let {
    onsubmit,
    ariaLabel,
    busy = false,
    error,
    novalidate = false,
    children,
    footer,
  }: Props = $props();

  let pending = $state(false);
  const working = $derived(busy || pending);

  async function submit() {
    if (working) return;
    pending = true;
    try {
      await onsubmit();
    } finally {
      pending = false;
    }
  }
</script>

<form
  class="form"
  aria-label={ariaLabel}
  aria-busy={working}
  {novalidate}
  onsubmit={e => {
    e.preventDefault();
    void submit();
  }}
>
  <div role="alert">
    {#if error}<Notice tone="error" title={error} />{/if}
  </div>
  {@render children()}
  <div class="form-footer">
    <span class="form-status" role="status"
      >{#if working}<Spinner />{/if}</span
    >
    {@render footer?.(working)}
  </div>
</form>

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .form > :empty {
    display: none;
  }
  .form-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
  }
  .form-status {
    display: inline-flex;
  }
</style>
