<script lang="ts">
  import { SegmentedControl } from '@peacock/ui-kit';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { refreshSession } from '$lib/stores/session.svelte';
  import { mockRole, setMockRole, type MockRole } from './api';

  let role = $state<MockRole>(mockRole());

  const items: { label: string; value: MockRole }[] = [
    { label: 'Super-admin', value: 'super-admin' },
    { label: 'Member', value: 'member' },
    { label: 'Signed out', value: 'signed-out' },
  ];

  async function choose(next: MockRole) {
    role = next;
    setMockRole(next);
    await refreshSession();
    await goto(resolve(next === 'signed-out' ? '/signin' : '/'));
  }
</script>

<div class="mock-role" data-testid="mock-role">
  <span>Mock</span>
  <SegmentedControl {items} value={role} onchange={(v: MockRole) => void choose(v)} ariaLabel="Mock role" />
</div>

<style>
  .mock-role {
    position: fixed;
    left: var(--space-3);
    bottom: var(--space-3);
    z-index: var(--z-toast);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border: 1px dashed var(--color-warning);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    box-shadow: var(--shadow-md);
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  @media (max-width: 767px) {
    .mock-role {
      bottom: calc(var(--tabbar-height) + var(--space-2));
    }
  }
</style>
