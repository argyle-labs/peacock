<script lang="ts">
  import { pluginIconUrl } from '../icons/pluginIcons';

  interface Props {
    name?: string | undefined;
    src?: string | undefined;
    size?: number;
    label?: string;
  }
  let { name, src, size = 20, label }: Props = $props();

  let failed = $state<string | undefined>();
  const url = $derived(src ?? (name ? pluginIconUrl(name) : undefined));
  const showImage = $derived(url !== undefined && failed !== url);
</script>

{#if showImage}
  <img
    class="icon"
    src={url}
    alt={label ?? ''}
    width={size}
    height={size}
    style="--icon-size: {size}px"
    onerror={() => (failed = url)}
  />
{:else}
  <span
    class="icon fallback"
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : 'true'}
    data-fallback={name}
    style="--icon-size: {size}px"
  >
    <svg viewBox="0 0 24 24" width="70%" height="70%" aria-hidden="true">
      <rect
        x="4"
        y="4"
        width="16"
        height="6"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      />
      <rect
        x="4"
        y="14"
        width="16"
        height="6"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      />
      <circle cx="8" cy="7" r="1" fill="currentColor" />
      <circle cx="8" cy="17" r="1" fill="currentColor" />
    </svg>
  </span>
{/if}

<style>
  .icon {
    display: inline-flex;
    flex-shrink: 0;
    width: var(--icon-size);
    height: var(--icon-size);
    border-radius: 5px;
    object-fit: contain;
    vertical-align: middle;
  }
  .fallback {
    align-items: center;
    justify-content: center;
    background: var(--color-accent-soft);
    color: var(--color-text-dim);
  }
</style>
