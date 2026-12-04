# Clean up disk

As an operator, I want to see exactly what a cleanup would remove, lock a folder from cleanup with an expiry, and run the cleanup so that I free disk without losing work in progress.

Platforms: web, iOS, Android, TUI · Starts: signed in, a host has declared cleanup roots

Design: [SystemDetail](../../design/boards/SystemDetail.dc.html#clean-up-disk)

## Acceptance criteria

1. Usage shows each path class against its budget and each volume against the free floor.
2. Dry run lists every item that would be deleted with path, class, size and age, and the total freed.
3. Items skipped (locked, too young, held by a build) show with reason.
4. Locking a folder requires an expiry and a reason; there is no "never expires" option. The lock appears with holder and expiry.
5. The operator can remove their own lock; removing someone else's is admin-only, goes through a plan, and notifies the holder.
6. A locked folder is never in the delete list; removing the lock is a separate intent.
7. Expired locks disappear by push.
8. Run cleanup is tied to the dry-run id. If state changed, the server refuses and returns a fresh dry run with the reason.
9. The UI renders the server's plan object as-is; the same plan is what CLI and MCP show, and a high-risk cleanup without a planId is refused by the server.
10. A high-risk cleanup or lock break is applied by the grant holder after the plan and step-up re-auth; there is no second-person approval.
11. While the session is elevated (recent-auth window) a high-risk apply runs without a prompt; outside it, the first high-risk apply prompts for step-up. The elevated state, remaining time and "drop elevation" are visible.
12. Locks are held in replicated state and survive failover of the orca serving the screen.
13. Result shows freed space and per-item failures.
14. By default a threshold breach produces a proposed cleanup plan and a notification; a grant holder applies it.
15. Automatic cleanup runs only when auto-repair is opted in by policy; the screen shows the effective setting and its source (fleet, class or member).
16. Automatic cleanups appear in history with what they removed.

## Preconditions

- Operator holds `systems.host:view` to see usage, `systems.host:delete` to run cleanup and `systems.host:update` to lock folders and edit policy.
- Declared roots and path classes exist (or none, for empty).

## Screen states

- empty: no declared roots; EmptyState explains cleanup policy.
- loading: usage or dry run being computed.
- populated: classes within budget, volumes above floor, dry-run list.
- error: request fails; Banner.
- degraded: a class over budget or a volume under the free floor; some items skipped because locked.

## Primitives and patterns

- exists: DataTable, ProgressBar, Badge, Button, Modal, SectionHead
- new: EmptyState, Skeleton, Banner, TextInput, Select (expiry), PlanView, LockList, Toast

## Orca tools and events

- storage.quota.list (CLI; not yet in openapi)
- storage.quota.enforce with dryRun (CLI; not yet in openapi)
- storage.quota.config (CLI; not yet in openapi)
- storage.lock.*: TBD (orca PR #1252, not in CLI or openapi)
- cleanup event: TBD

## Logic placement

- Server: candidate selection, lock and age checks, budgets, deletion, history.
- SDK: dry-run id tracking, subscription.
- UI: renders; forwards `dryRun(systemId)`, `run(dryRunId)`, `lock(path, expiry, reason)`, `unlock(lockId)`.

## Missing in orca

- Remediation policy (ask vs auto-repair) resolved fleet → class → member with source; `system.remediation.get/set` is per host only.
- Session elevation state (elevated, expires at) and a drop-elevation call; recent-auth window policy resolved fleet → class → member.
- `storage.quota.list` / `enforce` / `config` in the committed openapi.
- `storage.lock.list` / `create` / `delete` with holder, reason, mandatory expiry (PR #1252 not on this binary).
- Admin lock break via dry-run plan, audited, notifying the holder.
- `storage.quota.enforce` dry run returning a plan object, with `planId` required on a high-risk apply on every surface, so apply runs exactly the previewed set.
- Skipped-item reasons in the dry-run result.
- Cleanup history per system.
- Push events: `storage.quota.changed`, `storage.lock.changed`.
