# Sign in — wireframes

Low-fidelity frames for [sign-in](../../../stories/accounts/sign-in.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## empty

![empty](empty.svg) ([source](empty.txt))

- Signed out: username, password, Sign in and the Create one link (AC1, AC4).

## wrong-password

![wrong-password](wrong-password.svg) ([source](wrong-password.txt))

- A wrong password shows the server's error and stays signed out (AC2).

## signed-in

![signed-in](signed-in.svg) ([source](signed-in.txt))

- The right password lands on home, signed in as the operator (AC3).
