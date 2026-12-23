import type { Tone } from '@peacock/ui-kit';
import type {
  EntityKind,
  RealizationContext,
  RealizationState,
  RouteKind,
} from '$lib/proposed/network';

export const routeKind: Record<RouteKind, string> = {
  fqdn: 'FQDN',
  public_fqdn: 'Public FQDN',
  lan_v4: 'LAN IPv4',
  lan_v6: 'LAN IPv6',
  tailscale_fqdn: 'Tailscale FQDN',
  tailscale_v4: 'Tailscale IPv4',
  tailscale_v6: 'Tailscale IPv6',
};

export const routeKinds = Object.keys(routeKind) as RouteKind[];

export const contexts: { context: RealizationContext; label: string }[] = [
  { context: 'internal_dns', label: 'Internal DNS' },
  { context: 'public_dns', label: 'Public DNS' },
  { context: 'tailnet_dns', label: 'Tailnet DNS' },
  { context: 'proxy', label: 'Proxy' },
  { context: 'router', label: 'Router' },
];

export const realization: Record<RealizationState, { label: string; tone: Tone }> = {
  realized: { label: 'realized', tone: 'success' },
  drift: { label: 'drift', tone: 'warning' },
  pending: { label: 'pending', tone: 'info' },
  failed: { label: 'failed', tone: 'error' },
  unused: { label: '—', tone: 'neutral' },
};

export const entityKind: Record<EntityKind, string> = {
  system: 'system',
  service: 'service',
  container: 'Docker',
  vm: 'VM',
  lxc: 'LXC',
  share: 'share',
};
