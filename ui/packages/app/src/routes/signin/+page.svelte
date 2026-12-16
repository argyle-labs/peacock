<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import SignInScreen from '$lib/screens/accounts/SignInScreen.svelte';
  import { signIn } from '$lib/stores/session.svelte';

  let submitting = $state(false);
  let error = $state<string | null>(null);

  async function finish(username: string, password: string) {
    submitting = true;
    error = null;
    try {
      await signIn(username, password);
      await goto(resolve('/'));
    } catch (err) {
      error = err instanceof Error ? err.message : 'sign-in failed';
    } finally {
      submitting = false;
    }
  }

  function onSignIn(username: string, password: string) {
    void finish(username, password);
  }
</script>

<SignInScreen view={{ error, submitting, signUpHref: resolve('/signup') }} {onSignIn} />
