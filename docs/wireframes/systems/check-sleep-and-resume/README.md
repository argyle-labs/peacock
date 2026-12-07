# Check sleep and resume — wireframes

Low-fidelity frames for [check-sleep-and-resume](../../../stories/systems/check-sleep-and-resume.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## resume-ok

![resume-ok](resume-ok.svg) ([source](resume-ok.txt))

- Last resume ok, and the display mode after resume beside the mode before sleep (AC1, AC2).

## resume-failed

![resume-failed](resume-failed.svg) ([source](resume-failed.txt))

- A failed resume: badge at the top, the server's reason and events, and Diagnose (AC1, AC3, AC6).

## display-degraded

![display-degraded](display-degraded.svg) ([source](display-degraded.txt))

- The display came back at a lower refresh rate without HDR; badge and Repair (AC2, AC3, AC4).

## repair-plan

![repair-plan](repair-plan.svg) ([source](repair-plan.txt))

- The repair plan with the remediation policy and its source; it asks first (AC4).

## repaired

![repaired](repaired.svg) ([source](repaired.txt))

- The restored mode, checked by the server (AC5).
