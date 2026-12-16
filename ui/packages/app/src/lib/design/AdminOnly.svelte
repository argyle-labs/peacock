<script lang="ts">
  import type { Snippet } from 'svelte';
  import { isAdmin } from '$lib/nav';
  import { sessionSnapshot } from '$lib/stores/session.svelte';
  import Empty from './Empty.svelte';

  let { children }: { children: Snippet } = $props();
  const session = $derived(sessionSnapshot());
  const allowed = $derived(session.kind === 'signed-in' && isAdmin(session.user.role));
</script>

{#if allowed}{@render children()}{:else if session.kind === 'signed-in'}<Empty
    text="This page is for admins."
  />{/if}
