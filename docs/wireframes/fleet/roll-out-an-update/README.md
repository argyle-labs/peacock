# Roll out an update — wireframes

Low-fidelity frames for [roll-out-an-update](../../../stories/fleet/roll-out-an-update.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## available

![available](available.svg) ([source](available.txt))

- Available updates at the top of the app with Update everything (AC1).

## preview

![preview](preview.svg) ([source](preview.txt))

- Every system in the server's order with its changes; the asleep system stays in the roll, deferred until wake, with Wake first; the gateway goes last; skipped systems show why (AC2, AC4, AC5).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- MFA step-up outside the elevated window; no terminal password (AC6).

## rolling

![rolling](rolling.svg) ([source](rolling.txt))

- Each system's state and plugin progress by push, from the server's run record (AC7, AC8, AC9).

## done

![done](done.svg) ([source](done.txt))

- Each system's result with its reason and Retry; the rollup is not a full success (AC10, AC11).

## Earlier frames

Desktop frames are ~100 columns; the phone frame is ~40 columns. AC numbers refer to the story's current criteria.

### F1 Empty — fleet up to date

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                                         [ Preview update ] (dis.)  |
|  ( Preview )----( Apply )----( Result )                                                          |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|                                         (  check  )                                              |
|                                  All hosts are up to date                                        |
|                           No host has an available update.                                       |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

- Header: SectionHead, Button (Preview update, disabled), Stepper (new).
- Body: EmptyState (new).
- AC3: Apply step not reachable; no preview exists.

### F2 Loading — preview being computed

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                                                    [ Apply ] (dis.)|
|  (*Preview )----( Apply )----( Result )                                                          |
+--------------------------------------------------------------------------------------------------+
|  [ ] Host            Current           Target            Status                                  |
|  ----------------------------------------------------------------------------------------------- |
|  [ ] ░░░░░░░░        ░░░░░░░░          ░░░░░░░░          ░░░░░░                                  |
|  [ ] ░░░░░░░░        ░░░░░░░░          ░░░░░░░░          ░░░░░░                                  |
|  [ ] ░░░░░░░░        ░░░░░░░░          ░░░░░░░░          ░░░░░░                                  |
|                                                                   (spin) Computing preview       |
+--------------------------------------------------------------------------------------------------+
```

- Header: SectionHead, Stepper (new), Button (Apply, disabled).
- Body: DataTable with Skeleton (new) rows, Spinner.
- AC3: Apply disabled while no preview exists.

### F3 Populated — preview ready

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                              Preview computed 12s ago   [ Refresh ] [ Apply 3 ]    |
|  ( Preview*)----( Apply )----( Result )                                                          |
+--------------------------------------------------------------------------------------------------+
| Plan: 3 hosts update, 1 host skipped, order: serial, concurrency 1                    [Risk: low]|
+--------------------------------------------------------------------------------------------------+
|  [x] Host            Current           Target            Status                                  |
|  ----------------------------------------------------------------------------------------------- |
|  [x] (o) host-a      orca 0.14.2       orca 0.15.0       [will update]                           |
|  [x] (o) host-b      orca 0.14.2       orca 0.15.0       [will update]                           |
|  [x] (o) host-c      orca 0.14.1       orca 0.15.0       [will update]                           |
|  [ ] (o) host-d      orca 0.14.2       orca 0.15.0       [skipped] Policy: maintenance window    |
|                                                                    closed until 02:00            |
+--------------------------------------------------------------------------------------------------+
```

- Header: SectionHead, Stepper (new), Button (Refresh, Apply).
- Plan strip: PlanView (new), Badge (risk tone).
- Table: DataTable, Checkbox (new), StatusDot (system.health), Badge, Cell.
- AC2: Current and Target columns per host, rendered before any run.
- AC3: Apply enabled; preview exists and is fresh.
- AC5: host-d row shows skip Badge and server-supplied reason; checkbox disabled.

### F4 Populated — preview stale

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                                    [ Refresh ] [ Apply 3 ] (dis.)  |
|  ( Preview*)----( Apply )----( Result )                                                          |
+--------------------------------------------------------------------------------------------------+
| (!) Preview is stale: fleet state changed since it was computed. Refresh to apply.  [ Refresh ]  |
+--------------------------------------------------------------------------------------------------+
|  [x] Host            Current           Target            Status                                  |
|  [x] (o) host-a      orca 0.14.2       orca 0.15.0       [will update]                           |
|  ...                                                                                             |
+--------------------------------------------------------------------------------------------------+
```

- Banner (new, warning), Button, DataTable.
- AC3: Apply disabled because the server marks the preview stale.

### F6 Applying — in progress

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                              Rollout running    2 of 3 done        |
|  ( Preview )----( Apply*)----( Result )                                                          |
|  [=====================================-------------------]  66%                                 |
+--------------------------------------------------------------------------------------------------+
|  Host              Target            State                                                       |
|  ----------------------------------------------------------------------------------------------- |
|  (o) host-a        orca 0.15.0       [updated]                                                   |
|  (o) host-b        orca 0.15.0       [updated]                                                   |
|  (~) host-c        orca 0.15.0       [restarting]   [====------]                                 |
|  (-) host-d        orca 0.15.0       [skipped] Policy: maintenance window closed until 02:00     |
+--------------------------------------------------------------------------------------------------+
```

- Header: SectionHead, Stepper (new), ProgressBar (rollup from server).
- Body: HostResultList (new) with StatusDot, Badge, per-row ProgressBar.
- AC7: each host row carries its own state and progress.
- AC5: skipped host keeps its reason.
- AC8: rows change on pushed progress events; no refresh control, no poll.

### F7 Degraded — finished with mixed results

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                        [Partial: 2 updated, 1 failed, 1 skipped]   |
|  ( Preview )----( Apply )----( Result*)                                                          |
+--------------------------------------------------------------------------------------------------+
| (x) Rollout finished with failures. 1 host did not update.                     [ New preview ]   |
+--------------------------------------------------------------------------------------------------+
|  Host              Before         After          Result                                          |
|  ----------------------------------------------------------------------------------------------- |
|  (o) host-a        0.14.2         0.15.0         [success]                                       |
|  (o) host-b        0.14.2         0.15.0         [success]                                       |
|  (x) host-c        0.14.1         0.14.1         [failed] Health check failed after restart      |
|  (-) host-d        0.14.2         0.14.2         [skipped] Policy: maintenance window closed     |
+--------------------------------------------------------------------------------------------------+
```

- Header: SectionHead, Stepper (new), Badge (warning rollup).
- Banner (new, error), Button.
- Body: HostResultList (new), StatusDot, Badge.
- AC10: every host shows success or failure; failures carry a server reason.
- AC11: rollup Badge reads Partial, not Success, when any host failed.
- AC5: skip reason retained in result.

### F8 Healthy — finished, all succeeded

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                                       [Success: 3 updated]         |
|  ( Preview )----( Apply )----( Result*)                                                          |
+--------------------------------------------------------------------------------------------------+
|  (o) host-a        0.14.2         0.15.0         [success]                                       |
|  (o) host-b        0.14.2         0.15.0         [success]                                       |
|  (o) host-c        0.14.1         0.15.0         [success]                                       |
+--------------------------------------------------------------------------------------------------+
```

- SectionHead, Stepper (new), Badge (success), HostResultList (new).
- AC10: per-host success. AC11: Success rollup only when no host failed.

### F9 Error — preview or apply request fails

```text
+--------------------------------------------------------------------------------------------------+
| Fleet updates                                                                    [ Apply ] (dis.)|
|  ( Preview*)----( Apply )----( Result )                                                          |
+--------------------------------------------------------------------------------------------------+
| (x) Preview failed: update service unreachable on 2 members.                       [ Retry ]     |
+--------------------------------------------------------------------------------------------------+
|                                         (  !  )                                                   |
|                                   No preview available                                           |
+--------------------------------------------------------------------------------------------------+
```

- Banner (new, error) with server message, Button (Retry), EmptyState (new).
- AC3: Apply disabled; no valid preview. Apply failure uses the same Banner
  above the preview table, which stays visible.

### F10 Host detail drawer

```text
+------------------------------------------------------------+-------------------------------------+
| Fleet updates (result table)                               | host-c                         [x]  |
|                                                            |-------------------------------------|
|                                                            | (x) failed                          |
|                                                            | Before   orca 0.14.1                |
|                                                            | Target   orca 0.15.0                |
|                                                            | Reason   Health check failed after  |
|                                                            |          restart                    |
|                                                            | Steps  download ok / install ok /   |
|                                                            |        restart failed               |
+------------------------------------------------------------+-------------------------------------+
```

- Drawer, StatusDot, MetricRow, Badge.
- AC10: full failure reason and step outcome per host.

## Flow

1. The available banner's Update everything sends the `system.update` dry run -> preview.
2. A pushed fleet change marks the preview stale (F4); Refresh sends the dry run again.
3. Confirm asks for step-up outside the elevated window, then sends `system.update` with the plan id -> rolling.
4. Rolling rows update from `job.progress` over WS; reopening reads `system.update.status` -> done.
5. Done: selecting a system opens F10; Retry sends `system.update` for that system.
