# Change a system state — wireframes

Low-fidelity frames for [change-system-state](../../../stories/systems/change-system-state.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## actions

![actions](actions.svg) ([source](actions.txt))

- Only implemented verbs the operator holds a grant for (open-a-system AC14), and the elevated session with time left and Drop elevation (AC10).

## plan

![plan](plan.svg) ([source](plan.txt))

- A high-risk action shows the server plan: steps, affected workloads, downtime, risk, gateway flag and expiry, then Confirm (AC1, AC5, AC6, AC9, AC12).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- Outside the elevated window the first high-risk apply asks for step-up (AC2, AC10).

## applying

![applying](applying.svg) ([source](applying.txt))

- Progress per step while the system is locked by this job (AC16, AC18).

## result

![result](result.svg) ([source](result.txt))

- Success or failure with time, the audit record and rollback, and the entry in history (AC14, AC16).
