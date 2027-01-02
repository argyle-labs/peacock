<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import Form from './Form.svelte';
  import Modal from './Modal.svelte';

  interface Props {
    open: boolean;
    title: string;
    confirmLabel: string;
    danger?: boolean;
    busy?: boolean;
    /** The dialog can be read but not confirmed. */
    blocked?: boolean;
    error?: string | undefined;
    onconfirm: () => void | Promise<void>;
    oncancel: () => void;
    children: Snippet;
  }
  let {
    open,
    title,
    confirmLabel,
    danger = false,
    busy = false,
    blocked = false,
    error,
    onconfirm,
    oncancel,
    children,
  }: Props = $props();

  function handleClose() {
    if (open) oncancel();
  }
</script>

<Modal {open} {title} size="sm" dismissible={!busy} onclose={handleClose}>
  <Form onsubmit={onconfirm} {busy} {error}>
    {@render children()}
    {#snippet footer(working: boolean)}
      <Button disabled={working} onclick={oncancel}>Cancel</Button>
      <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={working || blocked}
        >{confirmLabel}</Button
      >
    {/snippet}
  </Form>
</Modal>
