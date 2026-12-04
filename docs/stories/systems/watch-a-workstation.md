# Watch a workstation

As an operator, I want to see whether a workstation is busy or quiet and why, what orca paused because of it, its sleep-after-idle setting, and wake it on demand so that orca never gets in the way of someone using the machine.

Platforms: web, iOS, Android, TUI · Starts: signed in, a workstation is joined

Design: [SystemDetail](../../design/boards/SystemDetail.dc.html#watch-a-workstation)

## Acceptance criteria

1. State shows busy or quiet with the server's reason (user active, gaming, on battery, ...).
2. While busy, a list shows what orca paused or deferred (updates, cleanup, builds, backups) and when each resumes.
3. By default idle sleep is proposed as a plan with a notification and a grant holder applies it; it happens automatically only when auto-repair is opted in by policy, shown with its source.
4. Sleep-after-idle shows the effective timeout and where it comes from (fleet, class or member policy); editing sets the member-level value with one update intent.
5. An asleep workstation shows "Wake" and shows pending until it reports up.
6. Work the server queued for an asleep workstation shows "will run on wake". The client itself never queues actions while offline.
7. State changes arrive by push.

## Preconditions

- System is a `systems.host` with the `workstation` class (categories.md); same lifecycle and verbs as any host.
- Operator holds `systems.host:view`; changing settings needs `systems.host:update`, wake needs `systems.host:start`.

## Screen states

- empty: no workstations in the fleet.
- loading: activity state not yet reported.
- populated: state busy or quiet with reason, paused work, idle settings.
- error: request fails; Banner.
- degraded: asleep (wake available) or unreachable.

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

- Remediation policy (ask vs auto-repair) resolved fleet → class → member with source; `system.remediation.get/set` is per host only.
- `workstation` class on `systems.host`, and class-level policy (yield-to-user, idle sleep, wake) resolved fleet → class → member, with the effective value and its source.
- Activity state (busy/quiet) with reason (orca #1264).
- List of work paused or deferred because of activity, with resume condition.
- Idle sleep policy get/set.
- `system.start` as wake (wake-on-LAN through a mesh neighbour).
- Push event: `system.activity.changed`.
