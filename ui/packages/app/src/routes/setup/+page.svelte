<script lang="ts">
  import Empty from '$lib/design/Empty.svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Button, Card, Icon } from '@peacock/ui-kit';
  import Actions from '$lib/design/Actions.svelte';
  import Field from '$lib/design/Field.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Stepper from '$lib/design/Stepper.svelte';
  import { design } from '$lib/design/source.svelte';

  const STEPS = ['Account', 'Two-factor', 'Machines'] as const;

  let step = $state(0);
  let code = $state('');
  let username = $state('');
  let password = $state('');
  let codeError = $state<string | null>(null);
  let totp = $state('');
  let totpError = $state<string | null>(null);
  let picked = $state<string[]>([]);
  let finished = $state(false);

  const machines = $derived(design().systems.filter(s => s.kind === 'host' || s.kind === 'device'));

  function account(e: SubmitEvent) {
    e.preventDefault();
    if (code === '000000') {
      codeError = 'That access code is not valid. Check the setup logs and try again.';
      return;
    }
    codeError = null;
    step = 1;
  }

  function twoFactor(e: SubmitEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(totp) || totp === '000000') {
      totpError = 'That code is wrong. Use the 6-digit code from your authenticator app.';
      return;
    }
    totpError = null;
    step = 2;
  }
</script>

<svelte:head><title>Set up orca · orca</title></svelte:head>

<PageHeader title="Set up orca" />
{#if !design().setupKey}
  <Empty text="orca has no first-run setup endpoint yet. Set orca up from its command line." />
{:else}
  <div class="narrow">
    <Card>
      <Stepper steps={STEPS} current={finished ? 3 : step} />
      {#if finished}
        <p class="ok" role="status">✓ orca is ready with {picked.length} machines.</p>
        <Actions
          ><Button
            variant="primary"
            onclick={() => {
              void goto(resolve('/dashboard'));
            }}>Go to dashboard</Button
          ></Actions
        >
      {:else if step === 0}
        <form onsubmit={account}>
          <Field label="Access code from the setup logs">
            <input
              bind:value={code}
              inputmode="numeric"
              required
              aria-invalid={codeError !== null}
            />
          </Field>
          {#if codeError}<p class="error" role="alert">{codeError}</p>{/if}
          <Field label="Username"
            ><input bind:value={username} required autocomplete="username" /></Field
          >
          <Field label="Password"
            ><input
              type="password"
              bind:value={password}
              required
              minlength="8"
              autocomplete="new-password"
            /></Field
          >
          <Actions><Button type="submit" variant="primary">Continue</Button></Actions>
        </form>
      {:else if step === 1}
        <form onsubmit={twoFactor}>
          <p>Add orca to your authenticator app with this key:</p>
          <p class="key">{design().setupKey}</p>
          <Field label="6-digit code"
            ><input
              bind:value={totp}
              inputmode="numeric"
              autocomplete="one-time-code"
              required
            /></Field
          >
          {#if totpError}<p class="error" role="alert">{totpError}</p>{/if}
          <Actions>
            <Button variant="ghost" onclick={() => (step = 0)}>Back</Button>
            <Button type="submit" variant="primary">Verify</Button>
          </Actions>
        </form>
      {:else}
        <p>orca found these machines on your network. Choose the ones to manage.</p>
        <Rows>
          {#each machines as m (m.id)}
            <li>
              <label class="grow pick"
                ><input type="checkbox" value={m.id} bind:group={picked} />
                <Icon name={m.icon} size={20} label="" />
                {m.name} <span class="dim">{m.address}</span></label
              >
            </li>
          {/each}
        </Rows>
        <Actions>
          <Button variant="ghost" onclick={() => (step = 1)}>Back</Button>
          <Button variant="primary" disabled={picked.length === 0} onclick={() => (finished = true)}
            >Finish</Button
          >
        </Actions>
      {/if}
    </Card>
  </div>
{/if}

<style>
  .narrow {
    max-width: 36rem;
  }
  .key {
    font-family: var(--font-mono);
    font-size: var(--text-lg);
    letter-spacing: 0.08em;
  }
  .pick {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .error {
    color: var(--color-error);
    font-size: var(--text-sm);
  }
  .ok {
    color: var(--color-success);
  }
</style>
