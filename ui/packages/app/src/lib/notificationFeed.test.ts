import { describe, expect, it } from 'vitest';
import type { ActionItem, NotificationView } from '$lib/client/types.gen';
import {
  badgeLabel,
  fromApprovals,
  fromNotifications,
  newestFirst,
  unreadCount,
} from './notificationFeed';

const view = (key: string, state: string, createdAt = 1): NotificationView => ({
  key,
  state,
  createdAt,
  updatedAt: createdAt,
  source: 'plex',
  severity: 'info',
  actionable: false,
  title: key,
  audience: 'user',
});

const approval = (id: string, state: ActionItem['state']): ActionItem => ({
  id,
  state,
  tool: 'system.reboot',
  detail: 'Reboot nas-1',
  dedupKey: id,
  createdAt: 5,
  updatedAt: 5,
  steps: [] as unknown as ActionItem['steps'],
});

describe('notification feed', () => {
  it('counts active notifications and pending approvals as unread', () => {
    const items = [
      ...fromNotifications([view('a', 'active'), view('b', 'dismissed'), view('c', 'suppressed')]),
      ...fromApprovals([approval('x', 'pending'), approval('y', 'completed')]),
    ];
    expect(items.map(i => i.id)).toEqual(['a', 'b', 'approval:x']);
    expect(unreadCount(items)).toBe(2);
  });

  it('labels the approval with its tool and plugin', () => {
    const [item] = fromApprovals([approval('x', 'pending')]);
    expect(item?.title).toBe('Approval needed: system.reboot');
    expect(item?.source).toBe('system');
    expect(item?.dismissable).toBe(false);
  });

  it('sorts newest first', () => {
    const items = fromNotifications([view('old', 'active', 1), view('new', 'active', 9)]);
    expect(newestFirst(items).map(i => i.id)).toEqual(['new', 'old']);
  });

  it.each([
    [0, ''],
    [1, '1'],
    [9, '9'],
    [10, '9+'],
    [120, '9+'],
  ])('badge for %i is %o', (count, label) => {
    expect(badgeLabel(count)).toBe(label);
  });
});
