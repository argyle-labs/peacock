import type { ActionItem, NotificationView } from '$lib/client/types.gen';

export interface FeedItem {
  id: string;
  kind: 'notification' | 'approval';
  title: string;
  text: string;
  at: number;
  unread: boolean;
  source: string;
  severity: string;
  dismissable: boolean;
  actionable: boolean;
  link: string | null;
  fixUrl: string | null;
  fixAction: string | null;
}

export interface FeedAction {
  id: 'approve' | 'deny';
  label: string;
  destructive: boolean;
}

export function fromNotifications(views: NotificationView[]): FeedItem[] {
  return views
    .filter(v => v.state === 'active')
    .map(v => ({
      id: v.key,
      kind: 'notification',
      title: v.title,
      text: v.body ?? '',
      at: v.createdAt,
      unread: true,
      source: v.source,
      severity: v.severity,
      dismissable: true,
      actionable: v.actionable,
      link: v.sourceRef ?? null,
      fixUrl: webUrl(v.fix?.url),
      fixAction: v.fix?.action ?? null,
    }));
}

export function fromApprovals(
  items: ActionItem[],
  seen: ReadonlySet<string> = new Set(),
  hidden: ReadonlySet<string> = new Set(),
): FeedItem[] {
  return items
    .filter(i => i.state === 'pending' && !hidden.has(i.id))
    .map(i => ({
      id: approvalKey(i.id),
      kind: 'approval',
      title: `Approval needed: ${i.tool}`,
      text: i.detail,
      at: i.createdAt,
      unread: !seen.has(i.id),
      source: i.tool.split('.')[0] ?? i.tool,
      severity: 'warn',
      dismissable: true,
      actionable: true,
      link: null,
      fixUrl: null,
      fixAction: null,
    }));
}

const APPROVAL_PREFIX = 'approval:';

function approvalKey(id: string): string {
  return `${APPROVAL_PREFIX}${id}`;
}

export function approvalId(item: FeedItem): string {
  return item.id.slice(APPROVAL_PREFIX.length);
}

export function actionsFor(item: FeedItem): FeedAction[] {
  if (item.kind !== 'approval') return [];
  return [
    { id: 'approve', label: 'Approve', destructive: false },
    { id: 'deny', label: 'Deny', destructive: true },
  ];
}

export function isInternalLink(link: string): boolean {
  return link.startsWith('/') && !link.startsWith('//');
}

export function webUrl(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export function newestFirst(items: FeedItem[]): FeedItem[] {
  return [...items].sort((a, b) => b.at - a.at);
}

export function unreadCount(items: FeedItem[]): number {
  return items.filter(i => i.unread).length;
}

export function badgeLabel(count: number): string {
  if (count <= 0) return '';
  return count > 9 ? '9+' : String(count);
}
