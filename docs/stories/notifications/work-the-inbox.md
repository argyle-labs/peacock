# Work the inbox

As an operator, I want to review deduplicated notifications, resolve them, and approve proposed actions so that I handle each problem once.

Platforms: web, iOS, Android, TUI · Starts: signed in, notifications are open

Design: [Notifications](../../design/boards/Notifications.dc.html#work-the-inbox)

## Acceptance criteria

1. Repeated occurrences are shown as one item with a count and last-seen time.
2. Items are ordered by severity then recency, as provided by the server.
3. Resolve moves an item out of the open list and keeps it under resolved.
4. An item with a proposed action shows its plan and an approve control.
5. Approving sends one intent and shows pending until the server confirms.
6. A disconnected feed shows a Banner and the data as stale.
7. New notifications appear from a pushed event without refresh.
8. Bulk select supports resolving several items at once.
9. The inbox shows alerts for every resource the operator can read, subscribed or not.
10. Alerts for resources the operator can't read never appear.
11. Each alert offers subscribe or unsubscribe for its resource, collection or area; channel delivery (ntfy, email, ...) follows those subscriptions only.
12. An admin starts with a default subscription to fleet-level alerts, shown as such and removable.

## Preconditions

- Operator is signed in.
- Notifications may carry a proposed action.

## Screen states

- empty: inbox is clear.
- loading: first fetch pending.
- populated: open and resolved notifications.
- error: list or action request fails.
- degraded: notification feed disconnected; showing last known data.

## Primitives and patterns

- exists: Badge, Button, Drawer, DataTable, StatusDot
- new: Tabs, Checkbox, Toast, Banner, EmptyState, Skeleton, ApprovalGate, PlanView, NotificationItem, RiskBadge

## Orca tools and events

- notify.list (named in brief)
- notify.update (resolve)
- proposed-action approve tool: TBD
- notification event: TBD

## Logic placement

- Server: dedupe, counting, ordering, proposed-action generation and execution.
- SDK: cache, subscription, optimistic resolve with rollback.
- UI: renders the view-model; forwards `resolve(ids)` and `approve(id)`.
