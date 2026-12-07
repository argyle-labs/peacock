# Install a plugin — wireframes

Low-fidelity frames for [install-a-plugin](../../../stories/plugins/install-a-plugin.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## catalog

![catalog](catalog.svg) ([source](catalog.txt))

- Available plugins with version, description and signer (AC1).

## choose-system

![choose-system](choose-system.svg) ([source](choose-system.txt))

- Each system with whether the plugin fits it, and the reason when it does not (AC2).

## plan

![plan](plan.svg) ([source](plan.txt))

- The server's install plan: signature, helper trust, tools, checks (AC3).

## step-up

![step-up](step-up.svg) ([source](step-up.txt))

- MFA step-up outside the elevated window; no terminal password (AC4).

## installing

![installing](installing.svg) ([source](installing.txt))

- Each step's progress by push (AC5).

## working

![working](working.svg) ([source](working.txt))

- Working only when tools respond and checks pass, with the counts (AC6).

## failing

![failing](failing.svg) ([source](failing.txt))

- Loaded with failing checks, each with its fix (AC7).
