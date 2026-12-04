# Model gap review (2026-11-26)

An independent adversarial review of docs/models/*. These items are open until the user decides each one.

1. DECIDED: every action fits a standard verb; plugins add no actions or grants of their own. Plugin-specific grants are scope only (`@plugin:<uuid>`).
2. DECIDED: Groups = people; Collections = resources.
3. DECIDED: allow-only and additive; `super` is unscoped and reserved for a separate super-admin account. (Original:)
   - deny vs allow-only;
   - how scopes combine;
   - whether `*` matches one segment or many;
   - whether `super` can be scoped.
4. DECIDED: area-level grants automatically cover categories added later in their area.
5. FIXED: grants.md uses area.kind.role names.
6. DECIDED: `systems` area (host, vm, lxc, container, hypervisor; mounts and shares under host); Caddy under `network.proxy`; no storage area.
7. DECIDED: categories are capabilities that resources expose via plugins; orca aggregates by capability across all providers.
8. DECIDED (2026-12-03): a widget runs on its attacher's grant. When the attacher loses the grant or is offboarded, the widget keeps working but is flagged for review; an admin must transfer ownership to someone who holds the grant, or remove it. (Original: widget principals lack rules for the attacher losing the grant, expiry, uninstall, and shared dashboards.)
9. DECIDED (2026-12-03): on grant revocation the server re-checks grants and closes affected push subscriptions immediately; the client shows "access changed" and refetches what it can still see. No stale data keeps flowing. (Original: push needs rules for grant revocation mid-subscription, backpressure, and who authorizes relayed data.)
10. DECIDED (2026-12-03): on instance failure the client reconnects through orca.scottkey.me to the next instance, resubscribes and refetches. In-flight actions show "outcome unknown — checking" and resolve from the job record. Jobs and locks live in replicated state, never on one instance. (Original: failover: rediscovering a node, resubscribing, and where locks and jobs live.)
11. DECIDED (2026-12-03): anyone holding the action's grant may apply a plan. A plan expires after about 15 minutes or as soon as the targeted state changes, and must then be re-planned. A risky plan is applied by the grant holder after the dry-run plan and step-up re-auth; revised 2026-12-03: no second approver at this time. Every plan, approval and apply is audited and linked to its rollback. (Original: plans: expiry, who may confirm, audit, and the link to remediation approvals and rollback.)
12. DECIDED (2026-12-03): the preview is the server's dry-run plan object. The UI renders it, the CLI prints it and MCP returns it. A high-risk apply on every surface requires a planId, so no surface can skip the preview. (Original: UI-only previews break parity with CLI and MCP for high-risk actions.)
13. No model yet for:
    - notifications: DECIDED (2026-12-03), see models/push.md "Notifications": anyone with read on a resource sees its alerts in the inbox; alerts are pushed to channels only for people who subscribe per resource, collection or area; alerts for resources you can't read never reach you; admins get a default subscription to fleet-level alerts;
    - remediation policy: DECIDED (2026-12-03), see models/plans.md "Remediation": everything asks by default (orca proposes a plan and notifies; a grant holder applies it); auto-repair is opt-in per policy fleet → class → member; covers detected repairs and configured automation such as disk cleanup and idle sleep;
    - offboarding;
    - locks: DECIDED (2026-12-03), see models/plans.md "Locks": anyone with read on a resource sees its locks (holder, reason, expiry); only admins can break someone else's lock, only via a plan (dry run first), audited, with the holder notified; every lock always expires;
    - audit scope;
    - kiosk;
    - access requests;
    - invites;
    - update policy.
14. DECIDED (2026-12-03): git is the store for all dashboard layouts, personal and shared. Concurrent changes go through a merge step; nothing is silently overwritten, and conflicts surface to the user to resolve. Personal layouts live under `dashboards/users/<user-uuid>/`, shared ones under `dashboards/shared/`. See models/widgets.md. (Original: per-user dashboards and "git wins": silent overwrites, and personal layouts end up in a shared repo.)
15. DECIDED (2026-12-03): one verb, `update`. There is no `upgrade`. Installing a newer version is `update` with a `version` (or channel-latest) field; config, placement and version changes are all `update`. (Original: `update` vs `upgrade` is confusing.)
16. Missing verbs (repair, approve, rotate, report), and the behaviour of a grant on a verb that doesn't exist yet.
    - move/migrate: DECIDED (2026-12-03): moving or migrating a workload or VM is `update` changing its placement target. No new verb; the `update` grant covers it. It still produces a dry-run plan and is high-risk.
17. DECIDED: the unified screen is "Systems" and covers everything.
18. DECIDED (2026-12-03): recent-auth window. A step-up re-auth keeps the session elevated for a window (default 15 min, set by orca policy fleet → class → member). Within it, high-risk plans apply without a per-action prompt; outside it, the first high-risk apply prompts. The UI shows the elevated state, its remaining time and "drop elevation". The plan still decides risk. See models/plans.md. (Original: risk decided at action time can't be predicted, so the UI can't know in advance whether a button needs re-auth.)
