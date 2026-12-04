# Place workloads

As an operator, I want to run, move, or scale to zero a workload or service on a chosen system, and set which systems act as runners so that work lands where there is capacity.

Platforms: web, iOS, Android, TUI · Starts: signed in, workloads exist

Design: [Workloads](../../design/boards/Workloads.dc.html#place-workloads)

## Acceptance criteria

1. Each workload shows its current system, replica count and state.
2. Run asks for a target system; candidates come from the server, ranked, with the reason for each exclusion.
3. Move is an `update` of the workload's placement target. It is high-risk: it always shows the server's dry-run plan (source, target, data moved, downtime) and applies after step-up re-auth by the grant holder; no second approver.
4. Scale to 0 shows what depends on the workload and keeps its config.
5. Scaled-to-0 workloads show as stopped with a "scale up" action.
6. Runner role is a per-system toggle showing current jobs and capacity; disabling it drains rather than kills, per server plan.
7. Progress and results arrive by push.

## Preconditions

- Operator holds `systems.<kind>:create` / `:update` on the target and the workload's category grant. Move is `:update` on the workload (changing its placement target); scale to 0 is `:stop`; runner role is `systems.host:update`.
- At least one workload exists (or none, for empty).

## Screen states

- empty: no workloads; EmptyState offers "deploy" ([adopt-a-service](adopt-a-service.md) adopt or a new spec).
- loading: placement or plan being computed.
- populated: workloads with current system, replicas and state.
- error: request fails; Banner with reason.
- degraded: a move or scale in progress, or a workload whose system is unreachable.

## Primitives and patterns

- exists: DataTable, Badge, StatusDot, Button, ToggleSwitch, Modal, Drawer
- new: EmptyState, Skeleton, Banner, Select, PlanView, TargetPicker, Toast

## Orca tools and events

- service.list, service.detail, service.instance.list/create/update/delete
- container.list, container.create, container.update
- spec.list, spec.detail
- deploy.list
- runner role: TBD
- workload move: `service.instance.update` / `container.update` with a placement target: TBD (no target field verified)
- workload scale: TBD
- workload change event: TBD

## Logic placement

- Server: candidate ranking, placement constraints, move and drain plans, risk.
- SDK: pending state, subscription.
- UI: renders; forwards `run(specId, targetId)`, `update(workloadId, {target: targetId})`, `scale(workloadId, n)`, `setRunner(systemId, on)`.

## Missing in orca

- Unified workload noun covering service instances, containers and guests.
- Placement target field on `service.instance.update` / `container.update` (and guest update), with a dry-run plan marked high-risk, so move is an `update`.
- Scale to zero / scale up (`replicas`) on service instances.
- Placement candidates with exclusion reasons.
- Runner role: per-system flag, current jobs, capacity, drain.
- Push event: `workload.changed`.
