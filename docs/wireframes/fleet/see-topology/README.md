# Topology and down propagation — wireframes

Low-fidelity frames for [see-topology](../../../stories/fleet/see-topology.md).
Desktop frames are 100 columns wide; the phone frame is 40 columns.

Legend: `●` up, `○` down (unexpected), `◌` down-by-dependency (expected),
`◐` stale, `[ ]` button, `▓` skeleton block, `>` keyboard focus.

AC references:

- AC1 node state shown (up / down / down-by-dependency)
- AC2 expected-down names root cause
- AC3 unexpected-down when all dependencies are up
- AC4 selection shows dependencies and dependents
- AC5 selecting root cause highlights its blast radius
- AC6 text/list alternative, keyboard navigable
- AC7 pushed state changes, no refresh
- AC8 stale source shown as stale

## F1 Loading

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                                        [ Graph | List ]                 |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|     ▓▓▓▓▓▓▓▓            ▓▓▓▓▓▓▓▓            ▓▓▓▓▓▓▓▓                                             |
|        |                   |                   |                                                 |
|     ▓▓▓▓▓▓▓▓  ------   ▓▓▓▓▓▓▓▓  ------   ▓▓▓▓▓▓▓▓                                             |
|                                                                                                  |
|     ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                                         |
|                                                                   Loading topology  (Spinner)    |
+--------------------------------------------------------------------------------------------------+
```

- Header: SectionHead (exists), SegmentedControl (exists) for Graph/List.
- Body: Skeleton (new) node placeholders, Spinner (exists).

## F2 Empty

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                                        [ Graph | List ]                 |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|                                   No topology known                                              |
|                  No hosts, services or dependencies are reported by any source.                  |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

- EmptyState (new) inside TopologyView (new).

## F3 Error

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                                        [ Graph | List ]                 |
+--------------------------------------------------------------------------------------------------+
| ! Topology request failed: <server message>                                        [ Retry ]     |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|                                   Topology unavailable                                           |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

- Banner (new, tone danger) with Button (exists) Retry; EmptyState (new) body.

## F4 Populated (all up)

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                     12 up  0 down  0 stale     [ Graph | List ]         |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|   ● nas-1 -----------+---------- ● plex                                                          |
|   (host)             |           (service)                                                       |
|                      +---------- ● sonarr ---------- ● sonarr-import                             |
|   ● node-4 ----------- ● caddy                                                                   |
|   (host)             (service)                                                                   |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

- Header counts: Badge (exists) x3. Graph (new) nodes carry StatusDot (exists).
- Regions: every node dot = AC1.

## F5 Degraded (main state)

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                  8 up  1 down  3 expected  1 stale   [ Graph | List ]   |
+--------------------------------------------------------------------------------------------------+
| ! 1 unexpected fault: nas-2-smb.  3 nodes down by dependency on nas-1.                           |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|   ○ nas-1   [ROOT CAUSE]-+------ ◌ plex        [expected · nas-1]                                |
|   (host, down)           |                                                                       |
|                          +------ ◌ sonarr      [expected · nas-1] --- ◌ sonarr-import            |
|                                                                        [expected · nas-1]        |
|   ● nas-2 --------------- ○ nas-2-smb  [UNEXPECTED]                                              |
|                                                                                                  |
|   ● node-4 ---------------- ● caddy        ◐ ct-2   [stale · last seen 4m]                       |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

- Banner (new, tone warning) summary; header Badge (exists) counts.
- Graph (new) inside TopologyView (new); StatusDot (exists) per node; Badge (exists) per class.
- nas-1 `○ ROOT CAUSE` = AC1. `◌ … [expected · nas-1]` = AC1, AC2.
- nas-2-smb `[UNEXPECTED]` with up dependency nas-2 = AC3.
- ct-2 `◐ stale · last seen` = AC8 (never rendered as `●`).
- Counts, banner and node classes update in place from the pushed topology/health event = AC7.

## F6 Degraded, phone width

```text
+--------------------------------------+
| Topology           [ Graph | List ]  |
| 8 up 1 down 3 exp 1 stale            |
+--------------------------------------+
| ! 1 unexpected: nas-2-smb            |
+--------------------------------------+
| Root causes                          |
|  ○ nas-1        takes down 3      >  |
|  ○ nas-2-smb    UNEXPECTED        >  |
| Expected down                        |
|  ◌ plex         via nas-1         >  |
|  ◌ sonarr       via nas-1         >  |
|  ◌ sonarr-import via nas-1        >  |
| Stale                                |
|  ◐ ct-2         last seen 4m      >  |
| Up (8)                            v  |
+--------------------------------------+
```

- Defaults to List on phone; Graph remains selectable.
- SectionHead (exists) groups; DataTable (exists) rows with StatusDot, Badge.
- Rows = AC1, AC2, AC3, AC8; list form = AC6.

## F7 List view (keyboard alternative), desktop

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                  8 up  1 down  3 expected  1 stale   [ Graph | List ]   |
+--------------------------------------------------------------------------------------------------+
| State          Node            Kind      Cause            Depends on       Dependents            |
|--------------------------------------------------------------------------------------------------|
|>○ down         nas-1           host      root cause       -                plex, sonarr (+1)     |
| ○ unexpected   nas-2-smb       service   all deps up      nas-2            -                     |
| ◌ expected     plex            service   nas-1            nas-1            -                     |
| ◌ expected     sonarr          service   nas-1            nas-1            sonarr-import         |
| ◌ expected     sonarr-import   service   nas-1            sonarr           -                     |
| ◐ stale        ct-2            host      last seen 4m     -                -                     |
| ● up           nas-2           host      -                -                nas-2-smb             |
+--------------------------------------------------------------------------------------------------+
```

- DataTable (exists) with Cell (exists), StatusDot, Badge.
- Arrow keys move focus row to row; Enter sends `select(nodeId)` = AC6.
- State/Cause columns = AC1, AC2, AC3, AC8.

## F8 Node selected — expected-down node (Drawer)

```text
+------------------------------------------------------------+-------------------------------------+
| Topology                                                   | sonarr                         [x]  |
+------------------------------------------------------------+-------------------------------------+
|                                                            | ◌ down · expected                   |
|   ○ nas-1 ----------+------ ◌ plex                         | Root cause: nas-1             [>]   |
|                     |                                      |                                     |
|                     +======>◌ sonarr ===> ◌ sonarr-import  | Depends on                          |
|                             (selected)                     |  ○ nas-1        down · root cause   |
|   ● nas-2 --------- ○ nas-2-smb                            |                                     |
|                                                            | Dependents                          |
|                                                            |  ◌ sonarr-import  expected          |
+------------------------------------------------------------+-------------------------------------+
```

- Drawer (exists) with SectionHead (exists) "Depends on" / "Dependents", StatusDot, Badge.
- Selected edges emphasised in Graph (new).
- Dependencies/dependents lists = AC4. "Root cause: nas-1" = AC2; its link selects nas-1 (F9).

## F9 Root cause selected — blast radius highlighted

```text
+------------------------------------------------------------+-------------------------------------+
| Topology                                                   | nas-1                          [x]  |
+------------------------------------------------------------+-------------------------------------+
|                                                            | ○ down · root cause                 |
|  #○ nas-1#==========+=====>#◌ plex#                        | Takes down 3 nodes                  |
|                     |                                      |                                     |
|                     +=====>#◌ sonarr#===>#◌ sonarr-import# | Depends on                          |
|                                                            |  -                                  |
|   · nas-2 · · · · · · ○ nas-2-smb   (dimmed)               | Dependents (affected)               |
|   · node-4 · · · · · · ● caddy      (dimmed)               |  ◌ plex           expected          |
|                                                            |  ◌ sonarr         expected          |
|                                                            |  ◌ sonarr-import  expected          |
+------------------------------------------------------------+-------------------------------------+
```

- `#…#` = highlighted nodes; unaffected nodes dimmed. Graph (new), Drawer (exists).
- Highlight set and "Takes down 3" come from the view-model = AC5; lists = AC4.
- In List view the same affected rows are highlighted in the DataTable = AC5, AC6.

## F10 Unexpected-down node selected

```text
+------------------------------------------------------------+-------------------------------------+
| Topology                                                   | nas-2-smb                      [x]  |
+------------------------------------------------------------+-------------------------------------+
|                                                            | ○ down · UNEXPECTED                 |
|   ● nas-2 ==========> ○ nas-2-smb (selected)               | All dependencies are up             |
|                                                            |                                     |
|                                                            | Depends on                          |
|                                                            |  ● nas-2        up                  |
|                                                            | Dependents                          |
|                                                            |  -                                  |
+------------------------------------------------------------+-------------------------------------+
```

- Drawer (exists), Badge (exists, tone danger) "UNEXPECTED" = AC3; lists = AC4.

## F11 Stale node selected

```text
+------------------------------------------------------------+-------------------------------------+
| Topology                                                   | ct-2                           [x]  |
+------------------------------------------------------------+-------------------------------------+
|                                                            | ◐ stale · last seen 4m ago          |
|   ◐ ct-2 (selected)                                        | Source: system.health               |
|                                                            | State unknown until source reports. |
|                                                            | Depends on   -                      |
|                                                            | Dependents   -                      |
+------------------------------------------------------------+-------------------------------------+
```

- Drawer (exists), StatusDot (stale tone), Badge; relTime (exists) for "last seen" = AC8; lists = AC4.

## F12 Pushed change (live update)

```text
+--------------------------------------------------------------------------------------------------+
| Topology                                  12 up  0 down  0 expected  0 stale  [ Graph | List ]   |
+--------------------------------------------------------------------------------------------------+
|   ● nas-1 ----------+------ ● plex                                                               |
|                     +------ ● sonarr ------ ● sonarr-import                                      |
|   ● nas-2 --------- ● nas-2-smb            ● ct-2                                                |
+--------------------------------------------------------------------------------------------------+
```

- Same TopologyView re-rendered from the pushed topology/health event; no reload control exists = AC7.
- The degraded Banner (F5) is removed when no node is down; an open Drawer keeps its selection and updates in place.

## Flow

1. Open Topology → F1 Loading (SDK subscribes; no intent).
2. Response arrives → F2 Empty, F3 Error, F4 Populated, or F5 Degraded (F6 on phone).
   - F3 Retry → re-fetch via SDK → back to F1.
3. Toggle Graph/List → F7 (view-local; no server intent).
4. Click or Enter on a node → `select(nodeId)` → F8 / F10 / F11 depending on node class.
5. Click a root cause (node or "Root cause" link in F8) → `select(rootId)` → F9 blast radius.
6. Close Drawer `[x]` / Esc → back to F5 or F7.
7. topology/health event pushed → F12 (or back to F5 on new faults), selection retained.
