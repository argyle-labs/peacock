import type {
  Block,
  CapabilityLine,
  Progress,
  Row,
  SeamPage,
  Stage,
} from '../../src/lib/proposed/page.ts';
import type {
  AllowedAction,
  Attention,
  DeclaredSource,
  Fact,
  HealthLevel,
  Status,
  Target,
  Text,
  Tile,
  Uuid,
} from '../../src/lib/proposed/plan.ts';
import { status, txt, uid } from './plans.ts';

export interface RowDraft {
  key: string;
  name: Text;
  summary?: Text;
  status?: Status | null;
  badges?: Status[];
  progress?: Progress | null;
  link?: Target | null;
  source?: DeclaredSource | null;
  remediation?: Row['remediation'];
  actions?: AllowedAction[];
}

export const row = (d: RowDraft): Row => ({
  id: uid(`row:${d.key}`),
  name: d.name,
  summary: d.summary ?? [],
  status: d.status ?? null,
  badges: d.badges ?? [],
  progress: d.progress ?? null,
  link: d.link ?? null,
  source: d.source ?? null,
  remediation: d.remediation ?? null,
  actions: d.actions ?? [],
});

export const rows = (
  id: string,
  title: string,
  items: Row[],
  empty: string,
  actions: AllowedAction[] = [],
): Block => ({ kind: 'rows', id, title, rows: items, empty: txt(empty), actions });

export const facts = (
  id: string,
  title: string,
  items: Fact[],
  actions: AllowedAction[] = [],
): Block => ({
  kind: 'facts',
  id,
  title,
  facts: items,
  actions,
});

export const capabilities = (id: string, title: string, items: CapabilityLine[]): Block => ({
  kind: 'capabilities',
  id,
  title,
  capabilities: items,
});

export const stages = (
  id: string,
  title: string,
  items: Stage[],
  actions: AllowedAction[] = [],
): Block => ({
  kind: 'stages',
  id,
  title,
  stages: items,
  actions,
});

export const fact = (id: string, label: string, value: Text): Fact => ({ id, label, value });

export const tile = (
  id: string,
  label: string,
  value: Text,
  health: HealthLevel = 'ok',
  target: Target | null = null,
): Tile => ({
  id,
  label,
  value,
  health,
  target,
});

export const stage = (key: string, title: Text, s: Status, detail: Text): Stage => ({
  id: uid(`stage:${key}`),
  title,
  status: s,
  detail,
});

export const OK = status('healthy', 'success');
export const RUNNING = status('running', 'success');
export const STOPPED = status('stopped', 'neutral');

export const healthOfAttention = (attention: Attention[]): HealthLevel =>
  attention.some(a => a.health === 'critical') ? 'critical' : attention.length ? 'warn' : 'ok';

export interface PageDraft {
  title: Text;
  subtitle?: Text | null;
  headline?: Text | undefined;
  health?: HealthLevel;
  tiles?: Tile[];
  attention?: Attention[];
  blocks: Block[];
  actions?: AllowedAction[];
}

export function page(d: PageDraft): SeamPage {
  const attention = d.attention ?? [];
  const count = attention.length;
  return {
    title: d.title,
    subtitle: d.subtitle ?? null,
    health: d.health ?? healthOfAttention(attention),
    headline:
      d.headline ??
      txt(count ? `${String(count)} ${count === 1 ? 'needs' : 'need'} attention` : 'All healthy'),
    tiles: d.tiles ?? [],
    attention,
    blocks: d.blocks,
    actions: d.actions ?? [],
  };
}

export const capability = (
  id: string,
  label: string,
  on: boolean,
  detail: Text,
): CapabilityLine => ({
  id,
  label,
  status: on ? status('available', 'success') : status('unavailable', 'neutral'),
  detail,
});

export type Id = Uuid;
