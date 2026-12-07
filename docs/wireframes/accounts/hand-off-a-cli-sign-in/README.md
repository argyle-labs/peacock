# Hand off a CLI sign-in to the web — wireframes

Low-fidelity frames for [hand-off-a-cli-sign-in](../../../stories/accounts/hand-off-a-cli-sign-in.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## signed-out

![signed-out](signed-out.svg) ([source](signed-out.txt))

- The sign-in form naming the client waiting on it (AC1).

## confirm-code

![confirm-code](confirm-code.svg) ([source](confirm-code.txt))

- The code to match against the terminal, with the client and when it asked (AC2).

## approved

![approved](approved.svg) ([source](approved.txt))

- The client is signed in as the approving operator (AC3, AC6).

## denied

![denied](denied.svg) ([source](denied.txt))

- The client was refused (AC4).

## expired

![expired](expired.svg) ([source](expired.txt))

- An expired or used link, and how to start again (AC5).
