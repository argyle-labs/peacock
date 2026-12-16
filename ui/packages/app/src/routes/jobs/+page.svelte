<script lang="ts">
  import { Badge, Button, Card, Spinner, type Tone } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Stack from '$lib/design/Stack.svelte';
  import { actions as act, design } from '$lib/design/source.svelte';
  import type { Job } from '$lib/design/types';

  const TONE: Record<Job['status'], Tone> = {
    running: 'info',
    done: 'success',
    failed: 'error',
    cancelled: 'neutral',
  };
  const LABEL: Record<Job['status'], string> = {
    running: 'Running',
    done: 'Healthy',
    failed: 'Failed',
    cancelled: 'Idle',
  };
  const MARK = { done: '✓', running: '', waiting: '–', failed: '✕' };

  let open = $state<string | null>(null);
  const data = $derived(design());
  const running = $derived(data.jobs.filter(j => j.status === 'running'));
  const recent = $derived(data.jobs.filter(j => j.status !== 'running'));
</script>

<svelte:head><title>Jobs · orca</title></svelte:head>

{#snippet steps(job: Job)}
  <ol class="steps">
    {#each job.steps as s, i (i)}
      <li class={s.state}>
        <span class="mark"
          >{#if s.state === 'running'}<Spinner size={12} />{:else}{MARK[s.state]}{/if}</span
        >
        {s.title}
      </li>
    {/each}
  </ol>
{/snippet}

<PageHeader title="Jobs" sub={`${String(running.length)} running`} />
<Stack>
  {#each running as job (job.id)}
    <Card title={job.title}>
      {#snippet actions()}<Button
          size="sm"
          variant="ghost"
          onclick={() => {
            act().cancelJob(job.id);
          }}>Cancel</Button
        >{/snippet}
      <p class="dim">{job.when}</p>
      {@render steps(job)}
    </Card>
  {:else}
    <Empty text="Nothing is running." />
  {/each}
  <Card title="Recent" count={recent.length}>
    <Rows>
      {#each recent as job (job.id)}
        <li>
          <span class="grow"><strong>{job.title}</strong> <span class="dim">{job.when}</span></span>
          <Badge tone={TONE[job.status]}>{LABEL[job.status]}</Badge>
          <Button
            size="sm"
            variant="ghost"
            ariaExpanded={open === job.id}
            onclick={() => (open = open === job.id ? null : job.id)}>Steps</Button
          >
          {#if open === job.id}<div class="full">{@render steps(job)}</div>{/if}
        </li>
      {/each}
    </Rows>
  </Card>
</Stack>

<style>
  .dim {
    margin: 0 0 var(--space-2);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .steps {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .steps li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) 0;
  }
  .mark {
    display: inline-flex;
    justify-content: center;
    width: 1.25rem;
  }
  .done .mark {
    color: var(--color-success);
  }
  .failed .mark {
    color: var(--color-error);
  }
  .waiting {
    color: var(--color-text-dim);
  }
  .full {
    flex-basis: 100%;
  }
</style>
