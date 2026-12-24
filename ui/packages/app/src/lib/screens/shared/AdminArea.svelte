<script lang="ts">
  import type { Snippet } from 'svelte';
  import { isAdmin } from '$lib/nav';
  import { sessionSnapshot } from '$lib/stores/session.svelte';
  import NeedsAdmin from './NeedsAdmin.svelte';

  let { children }: { children: Snippet } = $props();

  const session = $derived(sessionSnapshot());
</script>

{#if session.kind === 'signed-in'}
  {#if isAdmin(session.user.role)}
    {@render children()}
  {:else}
    <NeedsAdmin />
  {/if}
{/if}
