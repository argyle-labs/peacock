# Change a system state

As an operator, I want to update, reboot, sleep or wake a system, seeing the plan and risk first so that I can change a system's state without surprises.

Platforms: web, iOS, Android, macOS, TUI · Starts: signed in, on a system

Scope: mvp · decided · The basic safe actions (update, reboot, sleep, wake) with plan and confirmation.

Design: [SystemDetail](../../design/boards/SystemDetail.dc.html#change-system-state) · steps: step-up, applying, result

## Acceptance criteria

1. A high-risk action first requests a dry run and shows the plan (steps, affected workloads, downtime, risk); the operator confirms before it runs. Other actions execute directly (plans.md).
2. Risk is declared at action time by the server; high risk needs step-up re-auth before apply.
3. Update shows current and target version and uses the rollout view of [roll-out-an-update](../fleet/roll-out-an-update.md) for many systems.
4. Updating an asleep system shows "deferred until wake" with the option to wake first; the server decides.
5. Reboot of a host lists the guests and workloads that go down with it ([see-topology](../fleet/see-topology.md)).
6. The gateway or the orca serving this session is flagged as such and requires explicit confirmation.
7. Sleep shows what keeps the system awake (busy reason) and is unavailable when the server refuses.
8. Wake shows pending until the system reports up, by push.
9. The UI renders the server's plan object as-is; the same plan is what CLI and MCP show, and a high-risk apply without a planId is refused by the server.
10. While the session is elevated (recent-auth window) a high-risk apply runs without a prompt; outside it, the first high-risk apply prompts for step-up. The elevated state, remaining time and "drop elevation" are visible.
11. Any holder of the action's grant may confirm a plan, not only the person who requested it.
12. A plan shows its expiry (about 15 minutes); an expired plan cannot be confirmed and offers re-plan.
13. A risky plan is applied by the grant holder after the plan and step-up re-auth; there is no second-person approval.
14. The result links to the audit record and to the rollback for that apply.
15. Confirm sends one intent tied to the plan id. If state changed, the server refuses and returns a fresh plan with the reason; the UI shows both.
16. Result shows success or failure with reason and timestamp; the action appears in history.
17. If the connected orca fails mid-action, the action shows "outcome unknown — checking" and resolves from the job record after reconnect.
18. A system locked by another job shows "being changed by X" with reason, expiry and a link to the job, and actions are disabled.
19. An admin can break that lock only through a plan (dry run, confirm); the break is audited and the holder is notified.

## Preconditions

- Operator holds the matching standard-verb grant: `systems.<kind>:update` (version update, with a `version` or channel-latest field), `:restart` (reboot), `:stop` / `:start` (sleep / wake).
- Target system is visible in [see-systems](see-systems.md).

## Screen states

- empty: no action available for this system (nothing implemented or no grant); ActionBar hidden.
- loading: dry-run plan being computed.
- populated: plan shown with risk, affected workloads and approval need.
- error: plan or apply fails; Banner with reason.
- degraded: action deferred (system asleep), partially applied, or waiting on approval.

## Primitives and patterns

- exists: Button, Modal, Badge, StatusDot, ProgressBar, DataTable
- new: ActionBar, PlanView, RiskBadge, Banner, Toast, Stepper, HostResultList

## Orca tools and events

- system.update (dryRun preview, apply), system.update.status
- system.service.restart (service-level only)
- system reboot: TBD
- system sleep / wake: TBD
- action progress event: TBD

## Logic placement

- Server: plan, risk (action time), approval requirement, deferral, blast radius, gateway protection, execution.
- SDK: plan id tracking, pending state, event subscription.
- UI: renders plan and result; forwards `preview(action, systemId)` and `apply(planId)`.

## Missing in orca

- Session elevation state (elevated, expires at) and a drop-elevation call; recent-auth window policy resolved fleet → class → member.
- `system.restart` (reboot host/VM/LXC/container) with dry-run plan.
- `system.stop` / `system.start` mapped to sleep / wake, including wake-on-LAN.
- Uniform plan object (`planId`, steps, risk, approval required, expiry, rollback link) returned by every dry-run.
- High-risk applies of `system.update` / restart / stop / start require `planId` on every surface.
- Lock break as a plan, with holder notification.
- Audit records linking plan, approval, apply and rollback.
- Deferred-action queue: "apply when awake" for update/other verbs.
- Blast-radius field in plans (dependent guests and workloads).
- Gateway / self flag on systems.
- Push event: `job.progress` for lifecycle actions.

## Implementation

<!-- generated by npm run docs:stories -->

| Platform | Status | Test | Screenshots |
| --- | --- | --- | --- |
| Web | pending | none | actions, plan, step-up, applying, result |
| iOS | pending | `argyle-labs/orca-ios` `change-system-state.yaml` | actions, plan, step-up, applying, result |
| Android | pending | `argyle-labs/orca-android` `change-system-state.yaml` | actions, plan, step-up, applying, result |
| macOS | pending | none | actions, plan, step-up, applying, result |

- Web screen: none
- iOS, Android and macOS screen: `ChangeSystemStateScreen`

<!-- end of generated section -->
