import type { ActionItem, NotificationView } from '$lib/client/types.gen';

export interface FeedItem {
  id: string;
  title: string;
  text: string;
  at: number;
  unread: boolean;
  source: string;
  dismissable: boolean;
}

export function fromNotifications(views: NotificationView[]): FeedItem[] {
  return views
    .filter(v => v.state !== 'suppressed')
    .map(v => ({
      id: v.key,
      title: v.title,
      text: v.body ?? '',
      at: v.createdAt,
      unread: v.state === 'active',
      source: v.source,
      dismissable: v.state === 'active',
    }));
}

export function fromApprovals(items: ActionItem[]): FeedItem[] {
  return items
    .filter(i => i.state === 'pending')
    .map(i => ({
      id: `approval:${i.id}`,
      title: `Approval needed: ${i.tool}`,
      text: i.detail,
      at: i.createdAt,
      unread: true,
      source: i.tool.split('.')[0] ?? i.tool,
      dismissable: false,
    }));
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
