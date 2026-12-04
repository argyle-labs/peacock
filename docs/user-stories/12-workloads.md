# 12 Workloads

As an operator I can run, move, or scale to zero a workload or service on a
chosen system, and set which systems act as runners, so that work lands where
there is capacity.

Workloads are rows in the one Systems tree (story 08) under the "just workloads" view; this story covers the actions on them, not a separate screen.

## Preconditions

- Operator holds `systems.<kind>:create` / `:update` on the target and the workload's category grant. Scale to 0 is `:stop`; runner role is `systems.host:update`.
- At least one workload exists (or none, for empty).

## Screen states

- empty: no workloads; EmptyState offers "deploy" (story 07 adopt or a new spec).
- loading: placement or plan being computed.
- populated: workloads with current system, replicas and state.
- error: request fails; Banner with reason.
- degraded: a move or scale in progress, or a workload whose system is unreachable.

## Acceptance criteria

- [ ] Each workload shows its current system, replica count and state.
- [ ] Run asks for a target system; candidates come from the server, ranked, with the reason for each exclusion.
- [ ] Move shows a plan: source, target, data moved, downtime, risk; it goes through the approval gate when high risk.
- [ ] Scale to 0 shows what depends on the workload and keeps its config.
- [ ] Scaled-to-0 workloads show as stopped with a "scale up" action.
- [ ] Runner role is a per-system toggle showing current jobs and capacity; disabling it drains rather than kills, per server plan.
- [ ] Progress and results arrive by push.

## Primitives and patterns

- exists: DataTable, Badge, StatusDot, Button, ToggleSwitch, Modal, Drawer
- new: EmptyState, Skeleton, Banner, Select, PlanView, ApprovalGate, TargetPicker, Toast

## Orca tools and events

- service.list, service.detail, service.instance.list/create/update/delete
- container.list, container.create, container.update
- spec.list, spec.detail
- deploy.list
- runner role: TBD
- workload move/scale: TBD
- workload change event: TBD

## Logic placement

- Server: candidate ranking, placement constraints, move and drain plans, risk.
- SDK: pending state, subscription.
- UI: renders; forwards `run(specId, targetId)`, `move(workloadId, targetId)`, `scale(workloadId, n)`, `setRunner(systemId, on)`.

## Open (unresolved against existing docs)

- Move has no standard verb (`categories.md`); gap 16 lists move/migrate as missing. Mapping it to `update` with a new target, or adding a verb, needs a decision.

## Missing in orca

- Unified workload noun covering service instances, containers and guests.
- `workload.move` (or `service.instance.update` with target) with dry-run plan — the "move/migrate" verb from model gap 16.
- Scale to zero / scale up (`replicas`) on service instances.
- Placement candidates with exclusion reasons.
- Runner role: per-system flag, current jobs, capacity, drain.
- Push event: `workload.changed`.
