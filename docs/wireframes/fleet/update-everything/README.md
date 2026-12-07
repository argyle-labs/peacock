# Update everything — wireframes

Low-fidelity frames for [update-everything](../../../stories/fleet/update-everything.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## available

![available](available.svg) ([source](available.txt))

- Available updates at the top of the app with Update everything (AC1).

## preview

![preview](preview.svg) ([source](preview.txt))

- Every system in the server's order with its changes, the gateway last, and why any system is not in the roll (AC2, AC3).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- MFA step-up outside the elevated window (AC4).

## rolling

![rolling](rolling.svg) ([source](rolling.txt))

- Each system's state and plugin progress by push (AC5, AC6).

## done

![done](done.svg) ([source](done.txt))

- How many updated, and each system that did not with its reason and Retry (AC7, AC8).
