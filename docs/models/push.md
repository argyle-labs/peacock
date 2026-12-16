# Push contract

Recorded from the 2026-11-26 interview.

## Connection
- A client opens WebSocket connections to the orca it is calling, the system it is connected to at that moment.
- Everything on the mesh reaches the client through that orca. The connected orca relays data and actions from other systems, so the client never talks to any other system directly.
- If that orca goes away, the client fails over to another one automatically (from the interview) and shows the last known state, with actions disabled, until it reconnects.

## Internal transport
- WebSocket is only for clients. Real-time data between orca components uses an internal Rust transport, which does not have to be WebSocket: a Unix socket on the same machine, or the existing mesh channel between machines. The internal design is still open.

## Subscriptions
- The client subscribes only to what the open view shows. Changing views changes the subscriptions, and orca sends updates only for current subscriptions, filtered by the viewer's grants.
- Every signed-in client also keeps an always-on subscription to its user's notifications and jobs, whatever view is open.

## Grant revocation (decided 2026-12-03)
- On grant revocation the server re-checks grants and closes affected subscriptions immediately.
- The client shows "access changed" and refetches what it can still see. No stale data keeps flowing.

## Instance failure (decided 2026-12-03)
- The client reconnects through orca.scottkey.me to the next instance, resubscribes and refetches.
- In-flight actions show "outcome unknown — checking" and resolve from the job record.
- Jobs and locks live in replicated state, never on one instance.

## Notifications (decided 2026-12-03)
- Anyone with read on a resource sees its alerts in the inbox.
- Alerts are pushed to typed channels (ntfy, email, others) only for people who subscribe, per resource, collection or area.
- Alerts for a resource you can't read never reach you, in the inbox or on any channel.
- Admins get a default subscription to fleet-level alerts.
