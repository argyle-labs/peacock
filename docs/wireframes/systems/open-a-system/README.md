# Open a system — wireframes

Low-fidelity frames for [open-a-system](../../../stories/systems/open-a-system.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## overview

![overview](overview.svg) ([source](overview.txt))

- Header with name, kind, state, version, uptime and parent (AC1); health checks with server reasons (AC2); open alerts and subscribe (AC3).

## resources

![resources](resources.svg) ([source](resources.txt))

- Hardware (AC4), interfaces (AC5) and workloads linking to their detail (AC6).

## disk

![disk](disk.svg) ([source](disk.txt))

- Volume usage against the free floor (AC7), the read-only cleanup policy with Edit only under the grant (AC8), folder locks and the admin-only Break lock (AC9, AC10).

## history-and-logs

![history-and-logs](history-and-logs.svg) ([source](history-and-logs.txt))

- Charts over a selectable window (AC12) and paged logs (AC13, AC16).

## section-error

![section-error](section-error.svg) ([source](section-error.txt))

- A failed section shows its own error and retry without blanking the rest (AC15); logs without the grant read "no access" (AC13).
