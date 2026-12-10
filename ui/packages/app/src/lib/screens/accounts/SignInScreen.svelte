<script lang="ts">
  export interface SignInView {
    error: string | null;
    submitting: boolean;
    signUpHref: string;
  }

  let {
    view,
    onSignIn,
  }: { view: SignInView; onSignIn: (username: string, password: string) => void } = $props();

  let username = $state('');
  let password = $state('');

  function submit(e: SubmitEvent) {
    e.preventDefault();
    onSignIn(username, password);
  }
</script>

<div class="auth-wrap">
  <form onsubmit={submit} class="auth-form">
    <h1>Sign in to orca</h1>
    <label>
      Username
      <input type="text" bind:value={username} required autocomplete="username" />
    </label>
    <label>
      Password
      <input type="password" bind:value={password} required autocomplete="current-password" />
    </label>
    {#if view.error}
      <p class="error" role="alert">{view.error}</p>
    {/if}
    <button type="submit" disabled={view.submitting}>
      {view.submitting ? 'Signing in…' : 'Sign in'}
    </button>
    <p class="hint">
      No account? <a href={view.signUpHref}>Create one</a>.
    </p>
  </form>
</div>

<style>
  .auth-wrap {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 12vh var(--space-3) 0;
  }
  .auth-form {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 100%;
    max-width: 360px;
    box-sizing: border-box;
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
