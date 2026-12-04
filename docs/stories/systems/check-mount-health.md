# Check mount health

As an operator, I want to see mount health per host, including missing mounts, write failures and drift, with the fix proposed or applied so that I can restore storage without shelling into hosts.

Platforms: web, iOS, Android, TUI · Starts: signed in, hosts report mounts

Design: [Topology](../../design/boards/Topology.dc.html#check-mount-health)

## Acceptance criteria

1. Mounts are grouped per host, each row showing path, source and status.
2. A mount that reads but fails writes shows a "write failed" badge distinct from "down".
3. A configured mount that is not mounted at all shows a "missing" badge, distinct from "write failed" and "drift", with the expected path and source.
4. A mount whose actual state differs from desired shows a "drift" badge with desired vs actual.
5. A row with a proposed fix shows the plan in a PlanView and an approve control.
6. A row with an applied fix shows the result and timestamp, with no approve control.
7. A stale host is shown as stale, not as healthy.
8. Approving a proposed fix sends exactly one intent and shows pending until the pushed update arrives.
9. The list updates from a pushed event without a manual refresh.
10. The error state shows a Banner with retry; empty shows EmptyState.

## Preconditions

- Operator is signed in with read access to storage.
- At least one host reports mounts (or none, for the empty state).

## Screen states

- empty: no hosts report mounts.
- loading: first snapshot not yet received.
- populated: every mount healthy.
- error: mount list request fails.
- degraded: some mounts are missing, have write failures or drift; one host stale or unreachable.

## Primitives and patterns

- exists: DataTable, Badge, StatusDot, SectionHead, Spinner, Button
- new: EmptyState, Skeleton, Banner, CodeBlock, PlanView, ApprovalGate, HostResultList

## Orca tools and events

- storage.mount.list (named in brief)
- system.health (named in brief)
- storage.mount.update (mount fix propose/apply)
- mount change event: TBD

## Logic placement

- Server: missing-mount detection, write-failure detection, drift computation, fix proposal, risk, apply.
- SDK: entity cache keyed by id, WS subscription, optimistic pending state for the approve intent.
- UI: renders the view-model; forwards `approve_fix(mountId)`.
