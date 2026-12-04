# 08 Systems list

As an operator I can see every member and managed system in one list, with its
state, version, disk pressure and alerts, so that I know at a glance what needs
attention across the fleet.

## Preconditions

- Operator holds `systems:view` (or a narrower `systems.<kind>:view`, e.g. `systems.host:view`) at mesh, system or collection scope.
- Zero or more joined members and managed systems exist.

## Screen states

- empty: no systems visible to this operator; EmptyState offers "join a system".
- loading: first roster snapshot not yet received.
- populated: every row has state, version, disk pressure and alert count.
- error: roster request fails; Banner with retry.
- degraded: some rows stale or unreachable; relayed rows from a failed-over orca show last-known values.

## Acceptance criteria

- [ ] Rows cover hosts, VMs, LXCs, containers and hypervisors (the `systems` categories); workstations appear as hosts with a workstation badge. Each row shows its kind.
- [ ] VMs, LXCs and containers are nested under their parent host or hypervisor and can be collapsed.
- [ ] Each row shows one state from the server: up, asleep, busy, unreachable or stale; the UI does not derive it.
- [ ] Asleep is shown distinctly from unreachable.
- [ ] A stale row shows when it was last seen and is never rendered as up.
- [ ] Each row shows the orca version and a badge when an update is available.
- [ ] Each row shows disk pressure (the worst volume) as a ProgressBar with the server-assigned tone.
- [ ] Each row shows an alert count; clicking it opens the system's alerts in story 09.
- [ ] Filters for kind, capability and collection narrow the list; active filters are shown as removable chips.
- [ ] Filters are sent to the server; the client does not filter a full roster.
- [ ] Systems the operator cannot view are absent; a "hidden" count appears only if the widget rule allows it. Controls without a grant are hidden or disabled per the widget rule.
- [ ] When the connected orca fails, the list shows last-known values with actions disabled until it reconnects, resubscribes and refetches.
- [ ] Row changes arrive by push without polling.
- [ ] Selecting a row opens system detail (story 09).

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

## Open (unresolved against existing docs)

- `categories.md` lists no `systems.workstation`; this story treats a workstation as a `systems.host` with a flag. Needs a decision.
- flows `mesh-06` and `workloads-01` are separate Systems and Workloads screens; gap 17 says one "Systems" screen covers everything. The flows nav needs updating.

## Missing in orca

- `system.list` filter args: kind, capability, collection.
- `system.list` row fields: unified `kind` (host/vm/lxc/container/hypervisor/workstation) for managed, non-member systems; parent id.
- One server-computed `state` enum including `asleep` and `busy` (today: roster `state` is membership, not liveness).
- Per-row `update_available` without a separate dry-run per host.
- Per-row disk pressure summary (worst volume + tone).
- Per-row alert count and an alert entity (`system.alert.list`).
- Collections: `collection.list` / `collection.detail` (no collection noun exists).
- Push event: `system.changed` (roster/state delta).
