# Roll out an update

As an operator, I want to preview an update, apply it, and see the per-host result so that I know exactly which hosts changed and which failed.

Platforms: web, iOS, Android, TUI · Starts: signed in, an update is available

Design: [UpdatePolicy](../../design/boards/UpdatePolicy.dc.html#roll-out-an-update)

## Acceptance criteria

1. Preview lists each host with current and target version before anything runs.
2. Apply is disabled until a preview exists and is not stale.
3. While applying, each host shows its own progress state.
4. After apply, each host shows success or failure with a reason.
5. A failed host does not mark the rollout as fully successful.
6. Hosts skipped by server policy show the skip reason.
7. Progress updates arrive from pushed events without polling.
8. A high-risk rollout goes through the approval gate ([approve-a-plan](../notifications/approve-a-plan.md)).

## Preconditions

- At least one host has an available update (or none, for empty).
- Operator has permission to apply updates.

## Screen states

- empty: fleet up to date.
- loading: preview being computed.
- populated: preview listing hosts and version changes.
- error: preview or apply request fails.
- degraded: apply in progress or finished with mixed per-host results.

## Primitives and patterns

- exists: DataTable, ProgressBar, Badge, Button, StatusDot, SectionHead
- new: Stepper, Checkbox, Banner, EmptyState, Skeleton, PlanView, HostResultList

## Orca tools and events

- update preview tool: TBD
- update apply tool: TBD
- update progress event: TBD
- system.health (named in brief) for host state

## Logic placement

- Server: preview computation, ordering, concurrency, policy skips, per-host execution and rollup.
- SDK: event subscription, pending state.
- UI: renders preview and per-host results; forwards `apply(previewId)`.
