# Sign in

As an operator, I want to sign in with my username and password so that I can act on the fleet as myself.

Platforms: web, iOS, Android, TUI · Starts: signed out, has an account

Design: [SignIn](../../design/boards/SignIn.dc.html#sign-in)

## Acceptance criteria

1. Opening the client signed out shows the sign-in screen with a username field, a password field and a Sign in button.
2. Submitting a username with a wrong password shows the server's error and leaves the operator signed out.
3. Submitting the right username and password lands the operator signed in on the home screen.
4. The sign-in screen links to creating an account.

## Preconditions

- An account exists for the operator.
- The client holds no session.

## Orca tools and events

- `auth.signin`, `auth.me`, `auth.signup.status`

## Logic placement

- Server: credential check, error message, session issue.
- Client: forwards `signIn(username, password)`; renders the server's error verbatim.
