# 13 Workstation

As an operator I can see whether a workstation is busy or quiet and why, what
orca paused because of it, its sleep-after-idle setting, and wake it on demand,
so that orca never gets in the way of someone using the machine.

## Preconditions

- System is a `systems.host` flagged as a workstation (see story 08 open item).
- Operator holds `systems.host:view`; changing settings needs `systems.host:update`, wake needs `systems.host:start`.

## Screen states

- empty: no workstations in the fleet.
- loading: activity state not yet reported.
- populated: state busy or quiet with reason, paused work, idle settings.
- error: request fails; Banner.
- degraded: asleep (wake available) or unreachable.

## Acceptance criteria

- [ ] State shows busy or quiet with the server's reason (user active, gaming, on battery, ...).
- [ ] While busy, a list shows what orca paused or deferred (updates, cleanup, builds, backups) and when each resumes.
- [ ] Sleep-after-idle shows the current timeout; editing it sends one update intent.
- [ ] An asleep workstation shows "Wake" and shows pending until it reports up.
- [ ] Work the server queued for an asleep workstation shows "will run on wake". The client itself never queues actions while offline.
- [ ] State changes arrive by push.

## Primitives and patterns

- exists: StatusDot, Badge, DataTable, Button, ToggleSwitch, MetricRow, SectionHead
- new: Banner, EmptyState, Skeleton, TextInput (duration), Toast

## Orca tools and events

- system.list, system.detail
- busy/quiet activity state: TBD (orca issue #1264)
- paused work list: TBD
- idle sleep policy: TBD
- wake: TBD

## Logic placement

- Server: activity detection, busy reason, pause/defer decisions, idle timer, wake delivery.
- SDK: subscription, pending state.
- UI: renders; forwards `setIdleSleep(systemId, duration)`, `wake(systemId)`.

## Missing in orca

- Workstation flag on `systems.host` (or a category decision).
- Activity state (busy/quiet) with reason (orca #1264).
- List of work paused or deferred because of activity, with resume condition.
- Idle sleep policy get/set.
- `system.start` as wake (wake-on-LAN through a mesh neighbour).
- Push event: `system.activity.changed`.
