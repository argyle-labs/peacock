# Reboot to apply updates — wireframes

Low-fidelity frames for [reboot-to-apply](../../../stories/systems/reboot-to-apply.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## signal

![signal](signal.svg) ([source](signal.txt))

- The Reboot to apply badge on the roster row, visible without opening anything (AC1).

## detail

![detail](detail.svg) ([source](detail.txt))

- The sheet: running and installed kernel, driver module and userspace versions, the update that caused it, and that someone is using the workstation (AC2, AC3).

## plan

![plan](plan.svg) ([source](plan.txt))

- The change-system-state plan with the verification steps that run after (AC4).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- MFA step-up outside the elevated window; no terminal password (AC5).

## rebooting

![rebooting](rebooting.svg) ([source](rebooting.txt))

- Pending until the system reports up (AC6).

## verified

![verified](verified.svg) ([source](verified.txt))

- Each post-reboot check passed (AC7).

## still-pending

![still-pending](still-pending.svg) ([source](still-pending.txt))

- A failed check keeps the badge, shows what still differs, and offers Diagnose (AC8).
