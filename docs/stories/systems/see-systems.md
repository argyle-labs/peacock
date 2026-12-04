# See every system

As an operator, I want to see every member, managed system and service in one tree, with its state, version, disk pressure and alerts so that I know at a glance what needs attention across the fleet.

Platforms: web, iOS, Android, TUI · Starts: signed in, systems are joined

Design: [Workloads](../../design/boards/Workloads.dc.html#see-systems)

## Acceptance criteria

1. Rows cover hosts, VMs, LXCs, containers and hypervisors (the `systems` categories); workstations are `systems.host` rows with the `workstation` class, shown as a badge. Each row shows its kind.
2. VMs, LXCs, containers and services are nested in one tree under the system they run on and can be collapsed.
3. Saved views ("just hosts", "just workloads", "just services") switch the tree's filter; there is no separate Workloads or Services screen.
4. Each row shows one state from the server: up, asleep, busy, unreachable or stale; the UI does not derive it.
5. Asleep is shown distinctly from unreachable.
6. A stale row shows when it was last seen and is never rendered as up.
7. Each row shows the orca version and a badge when an update is available.
8. Each row shows disk pressure (the worst volume) as a ProgressBar with the server-assigned tone.
9. Each row shows an alert count for alerts the operator can read (independent of channel subscriptions); clicking it opens the system's alerts in [open-a-system](open-a-system.md).
10. Filters for kind, capability and collection narrow the list; active filters are shown as removable chips.
11. Filters are sent to the server; the client does not filter a full roster.
12. Systems the operator cannot view are absent; a "hidden" count appears only if the widget rule allows it. Controls without a grant are hidden or disabled per the widget rule.
13. When the connected orca fails, the list shows last-known values with actions disabled until it reconnects, resubscribes and refetches.
14. Row changes arrive by push without polling.
15. Selecting a row opens system detail ([open-a-system](open-a-system.md)).

## Preconditions

- Operator holds `systems:view` (or a narrower `systems.<kind>:view`, e.g. `systems.host:view`) at mesh, system or collection scope.
- Zero or more joined members and managed systems exist.

## Screen states

- empty: no systems visible to this operator; EmptyState offers "join a system".
- loading: first roster snapshot not yet received.
- populated: every row has state, version, disk pressure and alert count.
- error: roster request fails; Banner with retry.
- degraded: some rows stale or unreachable; relayed rows from a failed-over orca show last-known values.

## Primitives and patterns

- exists: DataTable, Cell, StatusDot, Badge, ProgressBar, SectionHead, SegmentedControl, Popover
- new: EmptyState, Skeleton, Banner, Select, Checkbox, FilterChips, SystemRow, TreeTable (nested rows)

## Orca tools and events

- system.list (roster: members, handshakes, discovered candidates)
- system.health
- system.topology (parent/child nesting)
- system.update (dryRun for update availability)
- system.telemetry.list (latest snapshot is already on system.list)
- systems roster change event: TBD

## Logic placement

- Server: state classification (up/asleep/busy/unreachable/stale), worst-volume pressure and tone, alert rollup, update availability, grant filtering, filter evaluation, nesting.
- SDK: entity cache keyed by system UUID, WS subscription scoped to the active filter.
- UI: renders rows; forwards `filter(kind, capability, collection)` and `open(systemId)`.

## Missing in orca

- `system.list` filter args: kind, capability, collection.
- `system.list` row fields: unified `kind` (host/vm/lxc/container/hypervisor/workstation) for managed, non-member systems; parent id.
- One server-computed `state` enum including `asleep` and `busy` (today: roster `state` is membership, not liveness).
- Per-row `update_available` without a separate dry-run per host.
- Per-row disk pressure summary (worst volume + tone).
- Per-row alert count and an alert entity (`system.alert.list`).
- Service rows in the systems tree (one query returning systems and services with parent ids).
- Saved views: list/create/update/delete for named filter sets.
- Collections: `collection.list` / `collection.detail` (no collection noun exists).
- Push event: `system.changed` (roster/state delta).
