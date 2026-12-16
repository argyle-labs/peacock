import { describe, expect, it } from 'vitest';
import type { ActionItem, NotificationView } from '$lib/client/types.gen';
import {
  actionsFor,
  approvalId,
  badgeLabel,
  fromApprovals,
  fromNotifications,
  isInternalLink,
  newestFirst,
  unreadCount,
  webUrl,
} from './notificationFeed';

const view = (
  key: string,
  state: string,
  extra: Partial<NotificationView> = {},
): NotificationView => ({
  key,
  state,
  createdAt: 1,
  updatedAt: 1,
  source: 'plex',
  severity: 'info',
  actionable: false,
  title: key,
  audience: 'user',
  ...extra,
});

const approval = (id: string, state: ActionItem['state']): ActionItem => ({
  id,
  state,
  tool: 'system.reboot',
  detail: 'Reboot nas-1',
  dedupKey: id,
  createdAt: 5,
  updatedAt: 5,
  steps: {} as ActionItem['steps'],
});

describe('notification feed', () => {
  it('lists active notifications and pending approvals, all unread', () => {
    const items = [
      ...fromNotifications([view('a', 'active'), view('b', 'dismissed'), view('c', 'suppressed')]),
      ...fromApprovals([approval('x', 'pending'), approval('y', 'completed')]),
    ];
    expect(items.map(i => i.id)).toEqual(['a', 'approval:x']);
    expect(unreadCount(items)).toBe(2);
  });

  it('an approval stops being unread once seen', () => {
    const [item] = fromApprovals([approval('x', 'pending')], new Set(['x']));
    expect(item?.unread).toBe(false);
  });

  it('carries the link, fix url and actionable flag from orca', () => {
    const [item] = fromNotifications([
      view('a', 'active', {
        sourceRef: '/systems/1',
        actionable: true,
        fix: { url: 'https://x.example/plan' },
      }),
    ]);
    expect(item).toMatchObject({
      link: '/systems/1',
      fixUrl: 'https://x.example/plan',
      actionable: true,
    });
  });

  it.each([
    ['javascript:alert(1)', null],
    ['JavaScript:alert(1)', null],
    ['data:text/html,x', null],
    ['/systems/1', null],
    ['not a url', null],
    ['https://x.example/plan', 'https://x.example/plan'],
    ['http://x.example/', 'http://x.example/'],
  ])('only http(s) fix urls survive: %s', (url, expected) => {
    expect(webUrl(url)).toBe(expected);
    const [item] = fromNotifications([view('a', 'active', { fix: { url } })]);
    expect(item?.fixUrl).toBe(expected);
  });

  it('approvals are dismissable and hidden ones stay hidden', () => {
    const items = fromApprovals(
      [approval('x', 'pending'), approval('y', 'pending')],
      new Set(),
      new Set(['x']),
    );
    expect(items.map(approvalId)).toEqual(['y']);
    expect(items[0]?.dismissable).toBe(true);
  });

  it('offers approve and a destructive deny only on approvals', () => {
    const [item] = fromApprovals([approval('x', 'pending')]);
    expect(item && approvalId(item)).toBe('x');
    expect(item && actionsFor(item)).toEqual([
      { id: 'approve', label: 'Approve', destructive: false },
      { id: 'deny', label: 'Deny', destructive: true },
    ]);
    const [note] = fromNotifications([view('a', 'active', { actionable: true })]);
    expect(note && actionsFor(note)).toEqual([]);
  });

  it.each([
    ['/systems/1', true],
    ['//evil.example', false],
    ['https://plex.tv', false],
    ['abc-123', false],
  ])('%s is an in-app link: %s', (link, internal) => {
    expect(isInternalLink(link)).toBe(internal);
  });

  it('sorts newest first', () => {
    const items = fromNotifications([
      view('old', 'active', { createdAt: 1 }),
      view('new', 'active', { createdAt: 9 }),
    ]);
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
