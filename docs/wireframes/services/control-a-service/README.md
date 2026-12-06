# Control a service — wireframes

Low-fidelity frames for [control-a-service](../../../stories/services/control-a-service.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## running

![running](running.svg) ([source](running.txt))

- Server state and only the actions that apply, with update offered when available (AC1, AC2).

## confirm-stop

![confirm-stop](confirm-stop.svg) ([source](confirm-stop.txt))

- Confirmation names the service and its system; Cancel runs nothing (AC3, AC4).

## busy

![busy](busy.svg) ([source](busy.txt))

- While an action runs the service shows busy and actions are disabled (AC5).

## stopped

![stopped](stopped.svg) ([source](stopped.txt))

- The new state arrives by push and the applicable actions follow it (AC2, AC6).

## failed

![failed](failed.svg) ([source](failed.txt))

- A failed action shows the server's reason and keeps the last known state (AC7).
