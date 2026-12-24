<script lang="ts" generics="V extends SeamVerb">
  import { untrack } from 'svelte';
  import type { SeamVerb, Verbs } from '$lib/proposed/client';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';
  import ScreenFrame from '../shared/ScreenFrame.svelte';
  import '../shared/screen.css';
  import SeamPageScreen from './SeamPageScreen.svelte';

  let { verb, args }: { verb: V; args: () => Verbs[V][0] } = $props();

  const view = useView(
    untrack(() => verb),
    () => args(),
  );
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<div class="sn-screen">
  <ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
    {#snippet children(data)}<SeamPageScreen view={data} />{/snippet}
  </ScreenFrame>
</div>
