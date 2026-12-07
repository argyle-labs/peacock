# Wake a system — wireframes

Low-fidelity frames for [wake-a-system](../../../stories/systems/wake-a-system.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## wol-off

![wol-off](wol-off.svg) ([source](wol-off.txt))

- The Power section of an up system with wake-on-LAN off, and Arm wake-on-LAN (AC1, AC2).

## arm-plan

![arm-plan](arm-plan.svg) ([source](arm-plan.txt))

- The server's plan, including granting the `orca-wol` helper and the one privilege it holds (AC2, AC3).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- MFA step-up outside the elevated window; no terminal password (AC3, AC4).

## armed

![armed](armed.svg) ([source](armed.txt))

- Armed, with interface, mode and persistence (AC5).

## asleep

![asleep](asleep.svg) ([source](asleep.txt))

- Wake now at the top of the page, naming the member that sends the packet (AC6).

## waking

![waking](waking.svg) ([source](waking.txt))

- Pending until the system reports up by push (AC7).

## awake

![awake](awake.svg) ([source](awake.txt))

- Up, with how long it took (AC7).
