# Widget and dashboard model

Recorded from the 2026-11-26 interview.

## One standard contract
- A widget's JSON carries everything: what to show (kind, data binding by UUID), actions (each mapped to a grant), layout (size, position, responsive hints), and presentation (theme tokens, emphasis, density).
- It is one versioned orca core schema, used by every client (web, TUI, iOS, Android). A client renders what it can and ignores hints it cannot use, never anything else.

## Schema origin
- The schema is orca's own and does not depend on any outside format.
- It is modelled on Home Assistant's dashboard config: a dashboard holds views, a view holds sections or a grid, and sections hold cards.
- Each card has a `type`, entity-style bindings (orca UUIDs), and tap/hold actions (orca actions, each grant-checked).

## Card types
- Orca core ships the built-in card types.
- Plugins can also register custom card types, as Home Assistant does. A custom card is registered with orca under its own `type`, and its bindings and actions still go through orca's grants.
- A custom card may declare a fallback built from built-in card types. Clients that cannot run custom cards (TUI, native mobile) render the fallback.
- A custom card without a fallback is not offered on those clients.

## Storage (decided 2026-12-03)
- Git is the store for every dashboard layout, personal and shared.
- Path convention: shared dashboards in `dashboards/shared/<dashboard-uuid>.json`; personal dashboards in `dashboards/users/<user-uuid>/<dashboard-uuid>.json`. Personal layouts never sit beside shared ones.
- Concurrent changes go through a merge step. Nothing is silently overwritten; a conflict is shown to the user, who resolves it before the change lands.

## Theming
- Each user picks their own theme. Cards use theme tokens only, never raw colours, so every theme applies to every card.
- Orca core ships a full set of themes, and more themes can be created on top of it. A theme is a set of values for orca's token schema, stored like dashboards and mirrored to git.
- Anyone can create themes for themselves.
- A holder of the theme grant can make a theme public or the mesh default. Being the default only sets the starting theme; users can still pick their own.

## Attacher loses the grant (decided 2026-12-03)
- A widget runs on its attacher's grant.
- When the attacher loses the grant or is offboarded, the widget keeps working but is flagged for review.
- An admin must transfer ownership to someone who holds the grant, or remove the widget.
