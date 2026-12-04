# Plans and previews

Recorded from the 2026-11-26 interview.

- Endpoints (CLI, MCP, API) execute by default. A dry run is opt-in, and it needs the same grant as the action itself.
- The UI always requests a dry run first for high-risk actions and shows the preview, and the user confirms before it executes. Other actions in the UI execute directly.
- A dry run returns a plan object: what will change, on which resources (by UUID), and the risk. Confirming executes that plan.
- A plan is tied to the state it was computed from. If that state changes before the user confirms, orca refuses to execute and returns a fresh preview with the reason the old plan was rejected (e.g. "Plex was restarted by Alex 30s ago").

## Who applies, expiry, audit (decided 2026-12-03)
- Anyone holding the action's grant may apply a plan.
- A plan expires after about 15 minutes, or as soon as the targeted state changes; it must then be re-planned.
- A risky plan is applied by the grant holder after the dry-run plan and step-up re-auth. There is no second-person approval at this time (revised 2026-12-03).
- Every plan, approval and apply is audited and linked to its rollback.

## One preview on every surface (decided 2026-12-03)
- The preview is the server's dry-run plan object. The UI renders it, the CLI prints it and MCP returns it.
- A high-risk apply requires a planId on every surface (UI, CLI, MCP, API), so no surface can skip the preview.

## Locks (decided 2026-12-03)
- Anyone with read on a resource sees its locks: holder, reason and expiry.
- Only an admin can break someone else's lock, and only through a plan (dry run first). The break is audited and the holder is notified.
- Every lock expires; there are no permanent locks.

## Recent-auth window (decided 2026-12-03)
- A step-up re-auth keeps the session elevated for a window: default 15 minutes, set by orca policy at fleet, then class, then member level.
- Within the window, high-risk plans apply without a per-action prompt. Outside it, the first high-risk apply prompts for step-up.
- The UI shows the elevated state, its remaining time, and a "drop elevation" control.
- The plan still decides risk; elevation only removes the repeat prompt.

## Remediation (decided 2026-12-03)
- Everything asks by default: orca proposes a plan and notifies, and a grant holder applies it.
- Auto-repair is opt-in, set by policy at fleet, then class, then member level.
- This covers detected repairs and configured automation (e.g. disk cleanup, idle sleep).
