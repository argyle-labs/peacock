<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import SignInScreen from './SignInScreen.svelte';

  const { Story } = defineMeta({
    title: 'Screens/Accounts/Sign in',
    component: SignInScreen,
    args: { onSignIn: () => undefined },
  });
</script>

<Story name="Empty" args={{ view: { error: null, submitting: false, signUpHref: '#' } }} />
<Story
  name="Wrong password"
  args={{ view: { error: 'invalid username or password', submitting: false, signUpHref: '#' } }}
/>
<Story name="Submitting" args={{ view: { error: null, submitting: true, signUpHref: '#' } }} />
