# Sign up — wireframes

Low-fidelity frames for [sign-up](../../../stories/accounts/sign-up.md), one per step in [`journeys/steps.json`](../../../../journeys/steps.json). Each `.svg` is rendered from the `.txt` beside it by `npm run wireframes`; edit the `.txt`.

## form

![form](form.svg) ([source](form.txt))

- The sign-up form, with the invite code field when the server requires one (AC1).

## invalid

![invalid](invalid.svg) ([source](invalid.txt))

- The server's error verbatim; nothing created (AC3).

## enroll-mfa

![enroll-mfa](enroll-mfa.svg) ([source](enroll-mfa.txt))

- Authenticator set-up: QR code, text key and a code to confirm it (AC4).

## created

![created](created.svg) ([source](created.txt))

- Signed in on the home screen (AC5).

## closed

![closed](closed.svg) ([source](closed.txt))

- Sign-up closed, with a link back to sign in (AC2).
