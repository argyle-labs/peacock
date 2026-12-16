# Design v1 decisions

1. Topology is the one holistic tree: network -> switch -> Proxmox cluster -> machines, collapsed below machines, expandable in place to any depth. A Network list sits beside it.
2. Every item has its own page, no slide-outs: SystemDetail is the system page, ServiceDetail the guest + service page.
3. Settings read as text until edited, and each saves on its own.
4. Each plugin has its own channel.
5. Several backup targets, each with its own schedule.
6. Disks and network shares are first-class; a share mounts at any level through the share and mount seams.
7. Every item can have several reachable routes.
8. Live Plex and Jellyfin sessions are shown.
9. Dashboard holds fleet CPU, memory and disk, stopped services, updates and media.
10. Standard user Home (Main) is notifications + search; media lives under Browse (MediaBrowse).
11. Requests, account provisioning and requests for a new kind of media go through admin approval (MediaRequests).
12. Admins land on the same Home with approvals on it (AdminHome).
13. Privacy mode masks addresses and aliases names (ServiceDetailPrivate).
14. Colourful design language with bold buttons.
15. Real repo icons everywhere (`boards/icon-*.svg`).
