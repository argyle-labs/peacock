# Design decisions

1. Topology is the one holistic tree: clusters, systems, guests, stacks and containers. Tapping a row expands it in place to any depth; › opens its page.
2. Every item has its own page, no slide-outs: SystemDetail is the system page, ServiceDetail the guest and service page.
3. An overview shows state, health, the one or two things that need attention and the primary actions. Each fact lives in exactly one tab; addresses and "reachable at" appear only in Routes.
4. Settings read as text until edited, and each saves on its own.
5. Each plugin has its own channel.
6. Several backup targets, each with its own schedule.
7. Disks and network shares are first-class; a share mounts at any level through the share and mount seams.
8. Every item can have several routes, ranked: a name first, then the Tailscale name, then an address only when no name exists. The top route is the default.
9. Dashboard groups what needs attention first, then systems, containers, services and storage as charts.
10. Home is one page for everyone: inbox, your services and requests, with approvals role-filtered in for admins.
11. Media lives under Browse (MediaBrowse). My services (MediaRequests) holds each app's sign-in, how to connect and paths, and the person's requests.
12. Requests, account provisioning and requests for a new kind of media go through admin approval.
13. Privacy mode masks addresses and aliases names (ServiceDetailPrivate).
14. Every board is a full light and dark design, phone first, with 44-pixel tap targets.
15. No orca or peacock logo or wordmark on any screen. Real app icons everywhere (`boards/icon-*.svg`).
