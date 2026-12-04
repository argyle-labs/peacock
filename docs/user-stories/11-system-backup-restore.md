# 11 System backup and restore

As an operator I can see a system's backups, run one now, verify it, and restore
from it, so that I can recover a system without hand steps.

## Preconditions

- Operator holds `systems.<kind>:backup` to run and `:restore` to restore.
- A backup target is configured (or none, for empty).

## Screen states

- empty: no backups for this system; EmptyState offers "back up now" or "configure backups".
- loading: backup list being fetched.
- populated: backups listed with time, size, checksum status and target.
- error: list, run or restore fails; Banner with reason.
- degraded: last backup failed or overdue, checksum mismatch, or target unreachable.

## Acceptance criteria

- [ ] Backups are listed newest first with time, size, target and checksum status.
- [ ] A backup with a failed or missing checksum is marked and cannot be selected for restore without override from the server.
- [ ] Schedule and next run are shown; overdue backups are flagged.
- [ ] "Back up now" shows progress by push and adds the new row when done.
- [ ] "Verify" runs a check and updates the checksum status.
- [ ] Restore shows a dry-run plan (what is overwritten, downtime, target) and applies after step-up re-auth by the grant holder; no second approver.
- [ ] Restore can target this system or a different one where the server allows it.
- [ ] The UI renders the server's plan object as-is; the same plan is what CLI and MCP show, and a high-risk apply without a planId is refused by the server.
- [ ] While the session is elevated (recent-auth window) a high-risk apply runs without a prompt; outside it, the first high-risk apply prompts for step-up. The elevated state, remaining time and "drop elevation" are visible.
- [ ] Restore scope is whole system here; single-service and single-file restore are flow `data-04`.
- [ ] Restore needs step-up (high risk) and resolves an interrupted job from its job record after failover.
- [ ] Result shows success or failure with reason.

## Primitives and patterns

- exists: DataTable, Badge, Button, ProgressBar, Modal, SectionHead
- new: EmptyState, Skeleton, Banner, PlanView, RiskBadge, Select, Toast

## Orca tools and events

- backup.list, backup.detail, backup.run, backup.check, backup.restore, backup.sync
- schedule.list (backup schedules)
- backup progress event: TBD

## Logic placement

- Server: schedule, overdue evaluation, checksum verification, restore plan and risk, execution.
- SDK: pending state, event subscription.
- UI: renders list and plans; forwards `run(systemId)`, `check(backupId)`, `restore(backupId, targetId, planId)`.

## Missing in orca

- Session elevation state (elevated, expires at) and a drop-elevation call; recent-auth window policy resolved fleet → class → member.
- `backup.list` filter by system id (whole-system backups as opposed to per-service).
- Whole-system backup (VM/LXC image, host config) as a backup kind.
- `backup.restore` dry-run plan object, `planId` required on apply on every surface, and cross-target restore.
- Overdue / last-result fields per system.
- Push event: `backup.progress` / `backup.changed`.
