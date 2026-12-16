import type { MeshInstance, MeshSnapshotOutput, TopologyClaim } from '$lib/client/types.gen';
import type { NodeKind, Status, System } from './types';

function statusOf(health: string): Status {
  if (health === 'up' || health === 'healthy') return 'Healthy';
  if (health === 'degraded') return 'Warning';
  if (health === 'down' || health === 'unreachable') return 'Failed';
  return 'Unknown';
}

function kindOf(m: MeshInstance): NodeKind {
  const virt = m.system?.virtualization?.toLowerCase() ?? '';
  if (virt === 'lxc') return 'lxc';
  if (virt === 'qemu' || virt === 'kvm' || virt === 'vm') return 'vm';
  return 'host';
}

export function toSystem(m: MeshInstance, all: MeshInstance[]): System {
  const parentPeer = m.system?.parent_peer_id ?? null;
  return {
    id: m.id,
    name: m.label,
    kind: kindOf(m),
    icon: m.system?.system_type ?? '',
    os: m.system?.system_type_label ?? '',
    status: statusOf(m.health),
    uptime: '',
    address: m.system?.primary_ipv4 ?? m.addresses[0]?.value ?? '',
    fqdn: m.system?.fqdn ?? '',
    parent: parentPeer ? (all.find(o => o.peer_id === parentPeer)?.id ?? null) : null,
    usage: null,
    cpuModel: '',
    memGb: 0,
    updates:
      m.update_available && m.version && m.update_latest
        ? [
            {
              id: `${m.id}-orca`,
              name: 'orca',
              from: m.version,
              to: m.update_latest,
              state: 'available',
            },
          ]
        : [],
    disks: [],
    shares: [],
    plugins: [],
    settings: [],
    backups: [],
    routes: [],
    history: [],
  };
}

const GUEST_KINDS: Record<string, NodeKind> = { lxc: 'lxc', qemu: 'vm', vm: 'vm' };
const SINGLE_HOST_PROVIDERS = new Set(['docker', 'dockge']);

function claimStatus(state: string | null | undefined): Status {
  if (state === 'running') return 'Healthy';
  if (state === 'stopped') return 'Idle';
  return 'Unknown';
}

function bareMember(id: string, label: string, role: string, health: string): MeshInstance {
  return {
    addresses: [],
    available_versions: [],
    health,
    id,
    label,
    origin: '',
    peer_id: '',
    port: 0,
    reachable_addrs: [],
    role,
    update_available: false,
  };
}

function guestOf(claim: TopologyClaim, parent: string | null, hostKnown: boolean): System {
  const id = claim.uuid?.length
    ? claim.uuid
    : `claim:${claim.provider}:${claim.provider_instance}:${claim.kind}:${claim.id}`;
  return {
    ...toSystem(bareMember(id, claim.name, 'guest', ''), []),
    kind: GUEST_KINDS[claim.kind] ?? 'vm',
    icon: claim.kind === 'lxc' ? 'lxc' : 'vm',
    os: `${claim.kind === 'lxc' ? 'LXC' : 'VM'}${hostKnown ? '' : ' · host unknown'}`,
    status: claimStatus(claim.state),
    parent,
  };
}

function clusterOf(name: string, quorate: boolean | null | undefined): System {
  const health = quorate === true ? 'up' : quorate === false ? 'degraded' : '';
  return {
    ...toSystem(bareMember(`cluster:${name}`, name, 'cluster', health), []),
    kind: 'cluster',
    icon: 'proxmox',
    os: 'Cluster',
  };
}

export function toTopology(
  members: MeshInstance[],
  snapshot: Pick<MeshSnapshotOutput, 'clusters' | 'cluster_membership'> | null,
): System[] {
  const systems = members.map(m => toSystem(m, members));
  const clusters = new Map<string, System>();
  for (const entry of snapshot?.clusters ?? []) {
    if (entry.name && !clusters.has(entry.name))
      clusters.set(entry.name, clusterOf(entry.name, entry.quorate));
  }
  members.forEach((m, i) => {
    const system = systems[i];
    const cluster = snapshot?.cluster_membership[m.peer_id];
    const node = cluster === undefined ? undefined : clusters.get(cluster);
    if (system && node && system.parent === null) system.parent = node.id;
  });
  const byHost = new Map<string, string>();
  for (const m of members)
    for (const name of [m.system?.hostname, m.label])
      if (name) byHost.set(name.toLowerCase(), m.id);
  const byMac = new Map<string, System>();
  members.forEach((m, i) => {
    const system = systems[i];
    if (system) for (const mac of m.system?.macs ?? []) byMac.set(mac.toLowerCase(), system);
  });
  const clusterIdOf = (m: MeshInstance): string | null => {
    const name = snapshot?.cluster_membership[m.peer_id];
    return name === undefined ? null : (clusters.get(name)?.id ?? null);
  };
  const placed = new Map<
    string,
    { claim: TopologyClaim; parent: string | null; known: boolean; rank: number }
  >();
  for (const m of members) {
    for (const claim of m.system?.claims ?? []) {
      if (!GUEST_KINDS[claim.kind]) continue;
      const key = `${claim.provider_instance}/${claim.id}`;
      const matched = claim.runs_on ? byHost.get(claim.runs_on.toLowerCase()) : undefined;
      const singleHost = !claim.runs_on && SINGLE_HOST_PROVIDERS.has(claim.provider);
      const cluster = clusterIdOf(m);
      const next =
        matched !== undefined
          ? { claim, parent: matched, known: true, rank: 3 }
          : singleHost
            ? { claim, parent: m.id, known: true, rank: 2 }
            : { claim, parent: cluster, known: false, rank: cluster === null ? 0 : 1 };
      const current = placed.get(key);
      if (!current || next.rank > current.rank) placed.set(key, next);
    }
  }
  const guests: System[] = [];
  for (const { claim, parent, known } of placed.values()) {
    const member = (claim.macs ?? [])
      .map(mac => byMac.get(mac.toLowerCase()))
      .find(s => s !== undefined);
    if (!member) {
      guests.push(guestOf(claim, parent, known));
    } else {
      member.kind = GUEST_KINDS[claim.kind] ?? member.kind;
      if (known && parent !== member.id) member.parent ??= parent;
    }
  }
  return [...clusters.values(), ...systems, ...guests];
}
