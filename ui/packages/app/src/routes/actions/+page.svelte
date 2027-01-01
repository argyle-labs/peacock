<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { SectionHead, Badge, Button } from '@peacock/ui-kit';
  import { activitiesList, activitiesPatch } from '$lib/client/sdk.gen';
  import type { ActivityItem as ActionItem } from '$lib/client/types.gen';
  import { unwrap } from '$lib/stores/runTool';
  import { toast } from '$lib/stores/notifications';
  import { createPoller } from '$lib/utils/polling';
  import { relTime } from '$lib/utils/format';
  import { errorMessage } from '$lib/utils/error';

  let items = $state<ActionItem[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let values = $state<Record<string, Record<string, string>>>({});
  let busy = $state<Record<string, boolean>>({});

  async function refresh() {
    try {
      const out = await unwrap(activitiesList({ query: { filter: { kind: 'action' }, limit: 200 } }));
      items = out.items.filter(i => i.state === 'pending' || i.state === 'running');
      error = null;
    } catch (e) {
      error = errorMessage(e);
    } finally {
      loading = false;
    }
  }

  function inputsOf(item: ActionItem) {
    return item.steps?.completion?.inputs ?? [];
  }

  function valueOf(id: string, name: string): string {
    return values[id]?.[name] ?? '';
  }

  function setValue(id: string, name: string, v: string) {
    values[id] = { ...(values[id] ?? {}), [name]: v };
  }

  async function copy(command: string) {
    try {
      const clipboard = navigator.clipboard as Clipboard | undefined;
      if (!clipboard) throw new Error('Clipboard is not available');
      await clipboard.writeText(command);
      toast.success('Copied');
    } catch (e) {
      toast.error(`Copy failed: ${errorMessage(e)}`);
    }
  }

  function announce(item: ActionItem) {
    if (item.state === 'completed') toast.success('Done');
    else if (item.state === 'running') toast.info('Running');
    else toast.error(item.outcome ?? 'Not done yet');
  }

  async function complete(item: ActionItem) {
    busy[item.id] = true;
    try {
      const pair = (name: string) => `${name}=${valueOf(item.id, name)}`;
      const inputs = inputsOf(item);
      const plain = inputs.filter(i => !i.secret).map(i => pair(i.name));
      const secret = inputs.filter(i => i.secret).map(i => pair(i.name));
      const out = await unwrap(
        activitiesPatch({
          path: { id: item.id },
          body: { state: 'completed', values: plain, secretValues: secret },
        }),
      );
      if (out.kind !== 'applied') throw new Error('completing returned a plan instead of applying');
      announce(out.value);
      values = Object.fromEntries(Object.entries(values).filter(([id]) => id !== item.id));
      await refresh();
    } catch (e) {
      toast.error(errorMessage(e));
      await refresh();
    } finally {
      busy[item.id] = false;
    }
  }

  async function dismiss(item: ActionItem) {
    busy[item.id] = true;
    try {
      await unwrap(activitiesPatch({ path: { id: item.id }, body: { state: 'dismissed' } }));
      items = items.filter(i => i.id !== item.id);
      await refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      busy[item.id] = false;
    }
  }

  function missing(item: ActionItem): string | null {
    const m = item.steps?.missingAccess;
    if (!m) return null;
    if (m.type === 'permission') return `${m.principal} lacks ${m.privilege} on ${m.path}`;
    return `Only ${m.superuser} can set ${m.setting}`;
  }

  function calls(item: ActionItem): { label: string; tool: string; args: string }[] {
    const c = item.steps?.completion;
    const shown = (label: string, call?: { tool: string; args?: unknown } | null) =>
      call ? [{ label, tool: call.tool, args: JSON.stringify(call.args ?? {}) }] : [];
    return [...shown('Checks with', c?.check), ...shown('Then retries', c?.retry)];
  }

  function ready(item: ActionItem): boolean {
    return inputsOf(item).every(i => valueOf(item.id, i.name) !== '');
  }

  const poller = createPoller({ fn: refresh, intervalMs: 15000 });
  onMount(poller.start);
  onDestroy(poller.stop);
</script>

<div class="page">
  <SectionHead title="Actions" />
  {#if error}
    <p class="banner-error" role="alert">{error}</p>
  {/if}
  {#if loading}
    <p class="dim" role="status">Loading…</p>
  {:else if items.length === 0 && !error}
    <p class="dim">Nothing to do</p>
  {/if}
  <ul class="items">
    {#each items as item (item.id)}
      <li class="item" aria-labelledby="action-{item.id}">
        <div class="head">
          <h3 class="title" id="action-{item.id}">
            <Badge tone="warning">{item.code ?? 'action'}</Badge>
          </h3>
          <Badge tone={item.state === 'running' ? 'info' : 'neutral'}>{item.state}</Badge>
          <span class="dim">{item.tool} · {relTime(Date.parse(item.updatedAt), 'ms').text}</span>
          {#if item.principal}
            <span class="dim">raised by {item.principal}</span>
          {/if}
        </div>
        <p class="reason">{item.steps?.reason ?? item.detail}</p>
        {#if missing(item)}
          <p class="dim">{missing(item)}</p>
        {/if}
        <ol class="steps">
          {#each item.steps?.steps ?? [] as step, i (i)}
            <li>
              <strong>{step.title}</strong>
              <p class="detail">{step.detail}</p>
              {#if step.command}
                <div class="command">
                  <code>{step.command}</code>
                  <Button
                    size="sm"
                    ariaLabel="Copy command for {step.title}"
                    onclick={() => copy(step.command ?? '')}>Copy</Button
                  >
                </div>
              {/if}
              {#if [step.host, step.runAs].some(Boolean)}
                <p class="dim">
                  {[step.host, step.runAs && `as ${step.runAs}`].filter(Boolean).join(' · ')}
                </p>
              {/if}
            </li>
          {/each}
        </ol>
        {#each inputsOf(item) as input (input.name)}
          <label class="input">
            <span>{input.label}</span>
            <input
              type={input.secret ? 'password' : 'text'}
              autocomplete={input.secret ? 'new-password' : 'off'}
              value={valueOf(item.id, input.name)}
              oninput={e => {
                setValue(item.id, input.name, e.currentTarget.value);
              }}
            />
          </label>
        {/each}
        {#if calls(item).length}
          <div class="calls">
            <p class="dim">Done runs, as you:</p>
            {#each calls(item) as call (call.label)}
              <p class="call">{call.label} <code>{call.tool}</code> <code>{call.args}</code></p>
            {/each}
          </div>
        {/if}
        {#if item.outcome}
          <p class="banner-error" role="alert">{item.outcome}</p>
        {/if}
        <div class="actions">
          <Button
            variant="primary"
            ariaLabel="{item.steps?.completion?.retry ? 'Done, retry' : 'Done'} {item.code ??
              item.tool}"
            disabled={busy[item.id] === true || item.state === 'running' || !ready(item)}
            onclick={() => complete(item)}
          >
            {item.steps?.completion?.retry ? 'Done, retry' : 'Done'}
          </Button>
          <Button
            ariaLabel="Dismiss {item.code ?? item.tool}"
            disabled={busy[item.id] === true}
            onclick={() => dismiss(item)}>Dismiss</Button
          >
        </div>
      </li>
    {/each}
  </ul>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .item {
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .head,
  .actions,
  .command {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .reason {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text);
  }
  .steps {
    margin: 0;
    padding-left: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
  .detail {
    margin: var(--space-1) 0;
  }
  .title {
    margin: 0;
    font-size: inherit;
  }
  .command code {
    flex: 1 1 16rem;
  }
  .command :global(.btn),
  .actions :global(.btn) {
    min-height: 44px;
    min-width: 44px;
  }
  code {
    font-size: var(--text-xs);
    white-space: pre-wrap;
    word-break: break-all;
    background: var(--color-surface-2);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-sm);
  }
  .calls,
  .call {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    font-size: var(--text-sm);
  }
  .call {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
  }
  .input {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    font-size: var(--text-sm);
  }
  .input input {
    font: inherit;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-text);
  }
  .banner-error {
    background: color-mix(in srgb, var(--color-error) 15%, transparent);
    border: 1px solid var(--color-error);
    color: var(--color-error);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    margin: 0;
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    margin: 0;
  }
</style>
