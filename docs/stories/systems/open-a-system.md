# Open a system

As an operator, I want to open one system and see its health, hardware, interfaces, workloads, disk usage with cleanup policy and folder locks, and recent history and logs so that I can diagnose it without shelling in.

Platforms: web, iOS, Android, TUI · Starts: signed in, on the systems list

Design: [SystemDetail](../../design/boards/SystemDetail.dc.html#open-a-system)

## Acceptance criteria

1. Header shows name, kind, state, version, uptime and parent (host or hypervisor).
2. Health section shows each check with status and reason from the server.
3. Alerts section lists this system's open alerts (same items as the inbox, [work-the-inbox](../notifications/work-the-inbox.md)) and a subscribe control for channel delivery on this system.
4. Hardware section shows OS, CPU, memory and GPUs.
5. Interfaces section lists each interface with addresses and link state.
6. Workloads section lists services, containers and guests running here, each linking to its own detail.
7. Disk section shows each volume's usage against the free floor and each path class against its budget.
8. Disk section shows the cleanup policy (budgets, free floor, min age) read-only, with an edit action only when the operator holds the grant.
9. Disk section lists active folder locks with path, holder, reason and expiry to anyone with read on the system.
10. Only an admin sees "break lock" on someone else's lock; it opens a plan first ([change-system-state](change-system-state.md) flow).
11. Mounts and shares appear under the host (`systems.host.mount`, `systems.host.share`) and link to mount health ([check-mount-health](check-mount-health.md)).
12. History shows CPU, memory and disk charts over a selectable window.
13. Logs are paginated and only show lines the operator's grants allow; without `:logs` the section shows "no access", not an empty list.
14. Actions available ([change-system-state](change-system-state.md), [back-up-and-restore](back-up-and-restore.md), [clean-up-disk](clean-up-disk.md)) are the standard verbs this system implements; a verb that isn't implemented is not shown, and a missing grant hides or disables the control per the widget rule.
15. A section that fails does not blank the other sections.
16. Live sections update by push; history and logs page by cursor.

## Preconditions

- Operator holds `systems.<kind>:view` on this system.
- Logs and history additionally require `systems.<kind>:logs`.

## Screen states

- empty: system has just joined and has reported no snapshot.
- loading: detail snapshot being fetched (on demand, peer-dispatched).
- populated: all sections filled.
- error: system unreachable or the detail call fails; Banner with retry and last-known values.
- degraded: some sections unavailable (e.g. no GPU info, logs denied); each shows its own reason.

## Primitives and patterns

- exists: SectionHead, MetricRow, StatusDot, Badge, ProgressBar, Chart, DataTable, Cell, Drawer, SegmentedControl
- new: Tabs, Skeleton, Banner, EmptyState, CodeBlock (log viewer), KeyValueList, SystemHeader, DiskUsagePanel, LockList, ActionBar

## Orca tools and events

- system.detail
- system.info.detail (hardware, processes, interfaces, GPUs, filesystems, history ring, SVG charts)
- system.health
- system.history
- system.logs
- service.list / service.instance.list, container.list (workloads)
- storage.quota.list (path-class budgets, volume free floor)
- storage.quota.config (cleanup policy)
- storage.lock.*: TBD (not in openapi or CLI)
- system detail change event: TBD

## Logic placement

- Server: health evaluation, workload placement lookup, quota accounting, log filtering by grant, allowed-actions list.
- SDK: cache per system, subscription to this system only, cursor pagination state.
- UI: renders sections; forwards `open(workloadId)`, `page(cursor)`, `setWindow(range)`.

## Missing in orca

- Alert entity per resource (`system.alert.list`) filtered by read grant.
- Alert subscriptions per resource, collection or area, driving channel delivery; default fleet-level subscription for admins.
- `storage.lock.list` / `storage.lock.create` / `storage.lock.delete` (folder locks with holder, reason, mandatory expiry) — not in openapi or CLI.
- Admin lock break as a dry-run plan, audited, notifying the holder.
- `storage.quota.*` absent from committed openapi (CLI has `list`, `enforce`, `config`); regenerate spec.
- `system.disk_usage` in CLI but not in openapi.
- Workloads-by-system query: one call returning services, containers and guests placed on a system.
- Allowed-actions list per system for the current principal.
- Grant-scoped log filtering in `system.logs` (today daemon log tail, admin-only).
- Health check list with per-check reason as a structured field.
- Push event: `system.detail.changed`.
