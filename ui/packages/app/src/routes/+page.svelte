<script lang="ts">
  import { Icon } from '@peacock/ui-kit';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import { currentUser } from '$lib/design/currentUser.svelte';
  import { resolve } from '$app/paths';
  import { design } from '$lib/design/source.svelte';
  import { isPrivacyOn } from '$lib/privacy/privacy.svelte';
  import type { LauncherApp } from '$lib/design/types';

  const data = $derived(design());
  const me = $derived(currentUser());
  const apps = $derived(me?.admin ? data.apps : []);
</script>

{#snippet tile(app: LauncherApp)}
  <Icon name={app.icon} size={44} label="" />
  <span class="text">
    <span class="name">{app.name}</span>
    <span class="purpose">{app.purpose}</span>
  </span>
{/snippet}

<svelte:head><title>Home · orca</title></svelte:head>

<PageHeader
  title={me ? `Hi, ${me.name}` : 'Welcome'}
  sub="Open an app, or ask for something new."
/>

<section class="block" aria-labelledby="apps-title">
  <h2 id="apps-title">Your apps</h2>
  {#if apps.length === 0}
    <div class="empty">
      <p>There's nothing to open yet.</p>
      <p>
        Ask your admin to give you access, or <a href={resolve('/requests')}>make a request</a>.
      </p>
    </div>
  {:else}
    <ul class="apps">
      {#each apps as app (app.id)}
        <li>
          {#if isPrivacyOn()}
            <div class="app">{@render tile(app)}</div>
          {:else}
            <a class="app" href={app.url} target="_blank" rel="external noreferrer">
              {@render tile(app)}
              <span class="sr">(opens in a new tab)</span>
            </a>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<section class="block" aria-labelledby="do-title">
  <h2 id="do-title">Things you can do</h2>
  <ul class="actions">
    <li><a class="action" href={resolve('/requests')}>Ask for a movie, show or book</a></li>
    <li><a class="action" href={resolve('/requests')}>See what you've asked for</a></li>
    {#if me?.admin}
      <li><a class="action" href={resolve('/people')}>Invite someone</a></li>
    {/if}
  </ul>
  <details class="help">
    <summary>Watch on your TV or phone</summary>
    <p>
      Most of these apps also have a TV and phone app. Install the app with the same name and sign
      in with the account your admin gave you.
    </p>
  </details>
  <details class="help">
    <summary>Get help</summary>
    <p>If something doesn't work or you can't sign in, ask your admin.</p>
  </details>
</section>

{#if me?.admin}
  <nav class="admin" aria-label="Admin">
    <span>Admin:</span>
    <a href={resolve('/dashboard')}>Dashboard</a>
    <a href={resolve('/systems')}>Systems</a>
  </nav>
{/if}

<style>
  .block {
    margin-bottom: var(--space-6);
  }
  h2 {
    margin: 0 0 var(--space-3);
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
  }
  .apps,
  .actions {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .apps {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  }
  .actions {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
    margin-bottom: var(--space-3);
  }
  .app {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-height: 88px;
    padding: var(--space-4);
    box-sizing: border-box;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    color: var(--color-text);
    text-decoration: none;
  }
  .app:hover {
    border-color: var(--color-accent);
  }
  .app:focus-visible,
  .action:focus-visible,
  .admin a:focus-visible,
  .help summary:focus-visible,
  .empty a:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  .name {
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
    overflow-wrap: anywhere;
  }
  .purpose {
    color: var(--color-text-muted);
  }
  .action {
    display: flex;
    align-items: center;
    min-height: 48px;
    padding: 0 var(--space-4);
    box-sizing: border-box;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-accent);
    font-weight: var(--weight-medium);
    text-decoration: none;
  }
  .help {
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    margin-bottom: var(--space-2);
  }
  .help summary {
    display: flex;
    align-items: center;
    min-height: 48px;
    padding: 0 var(--space-4);
    cursor: pointer;
    font-weight: var(--weight-medium);
  }
  .help p {
    margin: 0;
    padding: 0 var(--space-4) var(--space-4);
    color: var(--color-text-muted);
  }
  .empty {
    padding: var(--space-4);
    border: 1px dashed var(--color-border);
    border-radius: var(--radius-lg);
  }
  .empty p {
    margin: 0 0 var(--space-2);
  }
  .empty p:last-child {
    margin: 0;
  }
  .empty a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  .admin {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .admin a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
