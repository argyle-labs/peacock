<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Tone } from '../types';

  type NamedColor =
    | 'red'
    | 'orange'
    | 'yellow'
    | 'green'
    | 'teal'
    | 'cyan'
    | 'blue'
    | 'indigo'
    | 'purple'
    | 'pink'
    | 'gray'
    | 'accent';

  type Kind = 'proxmox' | 'storage' | 'workstation' | 'lxc' | 'vm' | 'switch';

  interface Props {
    /** Semantic intent — the DEFAULT, preferred prop. Maps to --color-{success,warning,error,info}
        or --color-accent. Use this unless the meaning genuinely is "this specific colour". */
    tone?: Tone;
    /** Named-colour escape hatch, from the full ramp (src/tokens/tokens.css). Use only when the
        meaning is a specific colour rather than a state. Accepts the legacy color names
        (green/yellow/red/blue/gray/purple/accent) for backward compatibility.
        Precedence: if both `tone` and `color` are passed, `color` wins — an explicit escape
        hatch should beat a default. */
    color?: NamedColor;
    kind?: Kind;
    children: Snippet;
  }
  let { tone = 'neutral', color, kind, children }: Props = $props();

  const tones: Record<Tone, string> = {
    neutral: 'var(--color-text-dim)',
    success: 'var(--color-success)',
    warning: 'var(--color-warning)',
    error: 'var(--color-error)',
    info: 'var(--color-info)',
    accent: 'var(--color-accent)',
  };
  const namedColors: Record<NamedColor, string> = {
    red: 'var(--color-red)',
    orange: 'var(--color-orange)',
    yellow: 'var(--color-yellow)',
    green: 'var(--color-green)',
    teal: 'var(--color-teal)',
    cyan: 'var(--color-cyan)',
    blue: 'var(--color-blue)',
    indigo: 'var(--color-indigo)',
    purple: 'var(--color-purple)',
    pink: 'var(--color-pink)',
    gray: 'var(--color-gray)',
    accent: 'var(--color-accent)',
  };

  // `kind` wins over `color`, which wins over `tone`.
  const resolved = $derived(
    kind !== undefined
      ? `var(--kind-${kind})`
      : color !== undefined
        ? namedColors[color]
        : tones[tone],
  );
</script>

<span class="badge" style="--badge-color: {resolved}">
  {@render children()}
</span>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px 8px;
    border-radius: var(--radius-pill);
    font-size: 11px;
    font-weight: var(--weight-bold);
    white-space: nowrap;
    background: color-mix(in srgb, var(--badge-color) 16%, transparent);
    color: color-mix(in srgb, var(--badge-color) 75%, var(--color-text));
  }
</style>
