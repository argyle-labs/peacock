<script lang="ts">
  import { glyphOf } from './icons/glyphs';

  interface Props {
    /** A name from `icons/glyphs.ts`; any other name draws the generic icon. */
    name?: string | null | undefined;
    size?: number;
    strokeWidth?: number;
  }
  let { name, size = 18, strokeWidth = 1.8 }: Props = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={glyphOf(name)} />
</svg>

<style>
  svg {
    flex-shrink: 0;
  }
</style>
