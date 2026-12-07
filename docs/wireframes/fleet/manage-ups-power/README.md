# Manage UPS power — wireframes

Low-fidelity frames for [manage-ups-power](../../../stories/fleet/manage-ups-power.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`. The provider named in the frames (nut) is example data.

## fleet-ups

![fleet-ups](fleet-ups.svg) ([source](fleet-ups.txt))

- Every UPS live; on battery and a UPS behind a VM show at the top level, and the row behind a VM carries Move to host (AC1, AC2).

## ups-detail

![ups-detail](ups-detail.svg) ([source](ups-detail.txt))

- The sheet: connection, which provider monitors it and from where, the dependency on the guest, and the shutdown chain in order with times (AC3).

## move-plan

![move-plan](move-plan.svg) ([source](move-plan.txt))

- The server's plan to monitor the UPS from the host, naming the provider, and the shutdown chain after it (AC4).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- MFA step-up outside the elevated window; privileged steps run through exact-privilege helpers (AC5).

## moved

![moved](moved.svg) ([source](moved.txt))

- The UPS monitored from the host, with the provider and each client connected (AC6).

## thresholds

![thresholds](thresholds.svg) ([source](thresholds.txt))

- Editable thresholds, checked against the chain's shutdown time before confirming (AC7).

## thresholds-saved

![thresholds-saved](thresholds-saved.svg) ([source](thresholds-saved.txt))

- The values the provider now uses, after the plan and step-up (AC8).
