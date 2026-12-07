# Restart the orca daemon — wireframes

Low-fidelity frames for [restart-the-orca-daemon](../../../stories/systems/restart-the-orca-daemon.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## running

![running](running.svg) ([source](running.txt))

- Restart orca among the actions of a member whose daemon is up (AC1).

## confirm

![confirm](confirm.svg) ([source](confirm.txt))

- What the restart interrupts, the grant it runs through, and the step-up note (AC2, AC3).

## restarting

![restarting](restarting.svg) ([source](restarting.txt))

- Pending until the daemon reports up (AC4).

## back-up

![back-up](back-up.svg) ([source](back-up.txt))

- Version and the time it came back (AC4).

## daemon-down

![daemon-down](daemon-down.svg) ([source](daemon-down.txt))

- Restart orca at the top of a daemon-down member's page, with the route the server picked (AC5, AC6).

## recovering

![recovering](recovering.svg) ([source](recovering.txt))

- Progress through the route that does not need the daemon (AC6).

## no-route

![no-route](no-route.svg) ([source](no-route.txt))

- No route, the reason, and Diagnose (AC7).
