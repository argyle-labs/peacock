<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Button, Card } from '@peacock/ui-kit';
  import Actions from '$lib/design/Actions.svelte';
  import Field from '$lib/design/Field.svelte';
  import { design } from '$lib/design/source.svelte';
  import SignInScreen from '$lib/screens/accounts/SignInScreen.svelte';
  import { signIn } from '$lib/stores/session.svelte';

  let submitting = $state(false);
  let error = $state<string | null>(null);
  let pending = $state<{ username: string; password: string } | null>(null);
  let code = $state('');
  let codeError = $state<string | null>(null);

  async function finish(username: string, password: string) {
    submitting = true;
    error = null;
    try {
      await signIn(username, password);
      await goto(resolve('/'));
    } catch (err) {
      error = err instanceof Error ? err.message : 'sign-in failed';
      pending = null;
    } finally {
      submitting = false;
    }
  }

  function onSignIn(username: string, password: string) {
    if (design().totpRequired) {
      pending = { username, password };
      return;
    }
    void finish(username, password);
  }

  function verify(e: SubmitEvent) {
    e.preventDefault();
    if (!pending) return;
    if (!/^\d{6}$/.test(code) || code === '000000') {
      codeError = 'That code is wrong. Use the 6-digit code from your authenticator app.';
      return;
    }
    codeError = null;
    void finish(pending.username, pending.password);
  }
</script>

{#if pending}
  <div class="totp">
    <Card title="Two-factor code">
      <form onsubmit={verify}>
        <p>Enter the 6-digit code from your authenticator app for {pending.username}.</p>
        <Field label="Code"><input bind:value={code} inputmode="numeric" autocomplete="one-time-code" aria-invalid={codeError !== null} required /></Field>
        {#if codeError}<p class="error" role="alert">{codeError}</p>{/if}
        <Actions>
          <Button variant="ghost" onclick={() => { pending = null; code = ''; codeError = null; }}>Back</Button>
          <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Signing in…' : 'Verify'}</Button>
        </Actions>
      </form>
    </Card>
  </div>
{:else}
  <SignInScreen view={{ error, submitting, signUpHref: resolve('/signup') }} {onSignIn} />
{/if}

<style>
  .totp {
    max-width: 26rem;
    margin: var(--space-10) auto;
  }
  .error {
    color: var(--color-error);
    font-size: var(--text-sm);
  }
</style>
