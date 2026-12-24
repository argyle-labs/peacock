import type { Verb } from '../../src/lib/proposed/client.ts';

const mock = (issue: number) => issue;

export const ISSUES = {
  plan: 1590,
  view: 1617,
  workload: 1618,
  topology: 1619,
  backup: 1620,
  account: 1621,
  library: 1622,
  acquire: 1623,
  notify: 1624,
  secret: 1625,
  plugin: 1626,
  network: 1627,
  route: 1591,
  service: 1602,
  rollout: 1554,
  change: 1628,
  disks: 1585,
  mounts: 1586,
  rank: 1587,
  replication: 1588,
  storage: 1589,
} as const;

export const MOCKED: Record<Verb, number> = {
  'nav.view': mock(ISSUES.view),
  'nav.search': mock(ISSUES.view),
  'plan.apply': mock(ISSUES.plan),
  'action.plan': mock(ISSUES.plan),
  'log.view': mock(ISSUES.view),
  'draft.open': mock(ISSUES.view),
  'draft.update': mock(ISSUES.view),
  'draft.plan': mock(ISSUES.view),
  'topology.view': mock(ISSUES.topology),
  'topology.node': mock(ISSUES.topology),
  'workload.overview': mock(ISSUES.workload),
  'workload.view': mock(ISSUES.workload),
  'backup.overview': mock(ISSUES.backup),
  'account.overview': mock(ISSUES.account),
  'library.overview': mock(ISSUES.library),
  'acquire.overview': mock(ISSUES.acquire),
  'notify.overview': mock(ISSUES.notify),
  'secret.overview': mock(ISSUES.secret),
  'plugin.overview': mock(ISSUES.plugin),
  'plugin.view': mock(ISSUES.plugin),
  'rollout.overview': mock(ISSUES.rollout),
  'change.overview': mock(ISSUES.change),
  'storage.overview': mock(ISSUES.storage),
  'storage.disk.list': mock(ISSUES.disks),
  'storage.mount.summary': mock(ISSUES.mounts),
  'storage.mount.view': mock(ISSUES.mounts),
  'storage.mount.rank': mock(ISSUES.rank),
  'storage.mount.probe': mock(ISSUES.rank),
  'storage.replication.summary': mock(ISSUES.replication),
  'storage.replication.editor': mock(ISSUES.replication),
  'storage.replication.plan': mock(ISSUES.replication),
  'route.index': mock(ISSUES.route),
  'route.view': mock(ISSUES.route),
  'route.plan': mock(ISSUES.route),
  'network.interface.list': mock(ISSUES.network),
  'network.router.view': mock(ISSUES.network),
  'dns.view': mock(ISSUES.network),
  'dns.resolve': mock(ISSUES.network),
  'network.migration.options': mock(ISSUES.network),
  'network.migration.plan': mock(ISSUES.network),
  'network.migration.view': mock(ISSUES.network),
  'service.overview': mock(ISSUES.service),
  'service.view': mock(ISSUES.service),
};

const isVerb = (verb: string): verb is Verb => Object.hasOwn(MOCKED, verb);

export function mockedHeader(verb: string): Record<string, string> {
  return isVerb(verb)
    ? {
        'x-orca-mocked': `https://gitea.scottkey.me/argyle-labs/orca/issues/${String(MOCKED[verb])}`,
      }
    : {};
}
