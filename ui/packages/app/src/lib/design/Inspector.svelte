<script lang="ts">
  import { Badge, Button, Icon, Popover } from '@peacock/ui-kit';
  import { serviceHref, systemHref } from './links';
  import { actions, design, serviceById, systemById } from './source.svelte';
  import { childrenOf } from './tree';
  import StatusBadge from './StatusBadge.svelte';

  let { id, onclose }: { id: string; onclose: () => void } = $props();

  let menu = $state(false);
  let note = $state<string | null>(null);

  const data = $derived(design());
  const sys = $derived(systemById(id));
  const svc = $derived(serviceById(id));
  const item = $derived(sys ?? svc);
  const parent = $derived(sys?.parent ? systemById(sys.parent) : svc ? systemById(svc.host) : undefined);
  const kids = $derived(sys ? childrenOf(data.systems, data.services, sys.id) : []);
  const href = $derived(sys ? systemHref(id) : serviceHref(id));
  const mounts = $derived(
    svc
      ? svc.mounts.map(m => `${m.path} ← ${data.systems.flatMap(s => s.shares).find(sh => sh.id === m.shareId)?.name ?? m.shareId}`)
      : (sys?.shares.map(sh => `${sh.name} (${sh.protocol.toUpperCase()}) → ${sh.tags.join(', ') || 'unused'}`) ?? []),
  );

  function restart() {
    menu = false;
    if (svc) actions().setRunning(svc.id, true);
    note = `${item?.name ?? ''} restarted.`;
  }
</script>

{#if item}
  <aside class="inspector" aria-label={`${item.name} details`}>
    <header>
      <Icon name={item.icon} size={28} label="" />
      <div class="grow">
        <strong>{item.name}</strong>
        <span class="dim">{sys ? sys.os : svc?.app}</span>
      </div>
      <StatusBadge status={item.status} />
      <button type="button" class="close" aria-label="Close details" onclick={onclose}>✕</button>
    </header>

    <section>
      <h3>Runs on</h3>
      {#if parent}<a href={systemHref(parent.id)}>{parent.name}</a>{:else}<span class="dim">Top of the network</span>{/if}
      {#if kids.length > 0}<p class="dim">Runs {kids.length}: {kids.map(k => k.item.name).join(', ')}</p>{/if}
    </section>
    <section>
      <h3>Connections</h3>
      {#if svc}
        {#each svc.connections as c (c.role + c.serviceId)}
          <p><Badge tone={c.ok ? 'success' : 'error'}>{c.ok ? 'OK' : 'Broken'}</Badge> {c.role} · <a href={serviceHref(c.serviceId)}>{serviceById(c.serviceId)?.name}</a></p>
        {/each}
      {:else if sys}
        {#each sys.routes as r (r.url)}<p>{r.name} · <span class="dim">{r.url}</span></p>{/each}
      {/if}
    </section>
    <section>
      <h3>Mounts</h3>
      {#each mounts as m (m)}<p class="dim">{m}</p>{:else}<p class="dim">None</p>{/each}
    </section>
    {#if note}<p class="ok" role="status">✓ {note}</p>{/if}

    <footer>
      <a class="open" {href}>Open</a>
      <Popover bind:open={menu} align="end">
        {#snippet trigger()}
          <Button size="sm" variant="ghost" ariaHaspopup="menu" ariaExpanded={menu} onclick={() => (menu = !menu)}>More</Button>
        {/snippet}
        <div class="menu" role="menu">
          <button type="button" role="menuitem" onclick={restart}>Restart</button>
          <a role="menuitem" href={svc ? serviceHref(svc.id) : href}>Logs</a>
        </div>
      </Popover>
    </footer>
  </aside>
{/if}

<style>
  .inspector {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    min-width: 0;
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .grow {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .close {
    border: 0;
    background: none;
    color: var(--color-text-dim);
    font: inherit;
    cursor: pointer;
  }
  h3 {
    margin: 0 0 var(--space-1);
    font-size: var(--text-xs);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }
  p {
    margin: var(--space-1) 0;
    overflow-wrap: anywhere;
    font-size: var(--text-sm);
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  a {
    color: var(--color-accent);
  }
  .ok {
    color: var(--color-success);
  }
  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .open {
    font-weight: var(--weight-semibold);
  }
  .menu {
    display: flex;
    flex-direction: column;
    min-width: 8rem;
  }
  .menu button,
  .menu a {
    padding: var(--space-2) var(--space-3);
    border: 0;
    background: none;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .menu button:hover,
  .menu a:hover {
    background: var(--color-surface-2);
  }
  @media (max-width: 767px) {
    .inspector {
      position: fixed;
      left: 0;
      right: 0;
      bottom: var(--tabbar-height);
      z-index: var(--z-popover);
      max-height: 60vh;
      overflow-y: auto;
      border-radius: var(--radius-xl) var(--radius-xl) 0 0;
      box-shadow: var(--shadow-lg);
    }
  }
</style>
