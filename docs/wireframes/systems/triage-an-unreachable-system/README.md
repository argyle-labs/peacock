# Triage a system that is not answering — wireframes

Low-fidelity frames for [triage-an-unreachable-system](../../../stories/systems/triage-an-unreachable-system.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## roster

![roster](roster.svg) ([source](roster.txt))

- The attention count and each row's state and one fix sit at the top level, no sheet needed (AC1, AC2, AC3).

## asleep

![asleep](asleep.svg) ([source](asleep.txt))

- The sheet for an asleep row: the server's evidence, Wake, and Stop treating as asleep (AC4, AC5, AC7).

## daemon-down

![daemon-down](daemon-down.svg) ([source](daemon-down.txt))

- Host reachable from a neighbour while the daemon does not answer, with the route a restart would use (AC4, AC5).

## gone

![gone](gone.svg) ([source](gone.txt))

- No neighbour reaches the host and it never announced sleep (AC4).

## diagnose

![diagnose](diagnose.svg) ([source](diagnose.txt))

- Findings from a member on the same network, each with its fix (AC6).
