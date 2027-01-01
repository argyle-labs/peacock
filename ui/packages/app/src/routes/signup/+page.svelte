<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { signUp, signupStatus } from '$lib/stores/session.svelte';

  let username = $state('');
  let password = $state('');
  let token = $state('');
  let submitting = $state(false);
  let errorMsg = $state<string | null>(null);
  let allowed = $state<boolean | null>(null);
  let reason = $state('');
  let inviter = $state<string | null>(null);

  const invite = page.url.searchParams.get('invite');
  const bootstrap = $derived(reason === 'bootstrap');
  const redeeming = $derived(reason === 'invite');

  onMount(async () => {
    const status = await signupStatus(invite);
    allowed = status?.allowed ?? false;
    reason = status?.reason ?? '';
    inviter = status?.inviter ?? null;
    if (!allowed) {
      errorMsg =
        reason === 'closed'
          ? 'Public sign-up is closed. Ask an admin to create your account.'
          : reason === 'invite_invalid'
            ? 'This invite is no longer valid. Ask for a new one.'
            : 'Sign-up unavailable.';
    }
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!allowed) return;
    if (!redeeming && password.length < 8) {
      errorMsg = 'Password must be at least 8 characters.';
      return;
    }
    submitting = true;
    errorMsg = null;
    try {
      const user = await signUp({
        username,
        password: redeeming ? null : password,
        token: bootstrap ? token : null,
        invite: redeeming ? invite : null,
      });
      const setup = user.provisioning?.passkeySetupUrl;
      if (setup) window.location.assign(setup);
      else await goto(resolve(redeeming ? '/signin' : '/'));
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'sign-up failed';
    } finally {
      submitting = false;
    }
  }
</script>

<div class="auth-wrap">
  <form onsubmit={submit} class="auth-form">
    <h1>{bootstrap ? 'Create the admin account' : 'Create an account'}</h1>
    {#if bootstrap}
      <p class="hint">
        This host has no users yet. Paste the one-time token from <code>&lt;state&gt;/bootstrap-token</code>;
        the first account becomes the admin.
      </p>
    {:else if redeeming && inviter}
      <p class="hint">Invited by {inviter}.</p>
    {/if}
    <label>
      Username
      <input type="text" bind:value={username} required autocomplete="username" disabled={!allowed} />
    </label>
    {#if !redeeming}
      <label>
        Password
        <input
          type="password"
          bind:value={password}
          required
          minlength={8}
          autocomplete="new-password"
          disabled={!allowed}
        />
      </label>
    {/if}
    {#if bootstrap}
      <label>
        Bootstrap token
        <input type="password" bind:value={token} required autocomplete="off" disabled={!allowed} />
      </label>
    {/if}
    {#if errorMsg}
      <p class="error" role="alert">{errorMsg}</p>
    {/if}
    <button type="submit" disabled={submitting || !allowed}>
      {submitting ? 'Creating…' : 'Create account'}
    </button>
    {#if !bootstrap}
      <p class="hint">
        Already have an account? <a href={resolve('/signin')}>Sign in</a>.
      </p>
    {/if}
  </form>
</div>

<style>
  .auth-wrap {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 12vh var(--space-4) 0;
  }
  .auth-form {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(100%, 360px);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 6px;
    padding: var(--space-4);
  }
  h1 {
    font-size: var(--text-lg);
    margin: 0 0 var(--space-2);
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }
  input {
    background: var(--color-bg);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: 4px;
    padding: 6px 8px;
    font-size: var(--text-sm);
  }
  button {
    background: var(--color-accent, var(--color-text));
    color: var(--color-bg);
    border: none;
    border-radius: 4px;
    padding: 8px;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .error {
    color: var(--color-error);
    font-size: var(--text-xs);
    margin: 0;
  }
  .hint {
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    margin: 0;
  }
</style>
