<script lang="ts">
  import { Badge, Card, type Tone } from '@peacock/ui-kit';
  import type { LogLevel, LogView } from '$lib/proposed/plan';
  import { relTime } from '$lib/utils/format';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';

  let { view }: { view: LogView } = $props();

  const levels: Record<LogLevel, Tone> = { info: 'neutral', warn: 'warning', error: 'error' };
</script>

<ScreenHead
  title={view.title}
  health={view.lines.some(line => line.level === 'error') ? 'warn' : 'ok'}
  headline={[{ text: `${String(view.lines.length)} entries` }]}
/>

<Card>
  <ol class="sn-list" aria-label="Log">
    {#each view.lines as line (line.id)}
      <li class="sn-row">
        <span class="sn-dim when">{relTime(line.at).text}</span>
        <Badge tone={levels[line.level]}>{line.level}</Badge>
        <span class="sn-grow"><Txt value={line.text} /></span>
      </li>
    {/each}
  </ol>
</Card>

<style>
  .when {
    min-width: 72px;
  }
</style>
