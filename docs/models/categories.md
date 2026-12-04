# Generic category catalog

Recorded from the 2026-11-26 interview. Orca core defines the catalog. Plugins declare which category they implement, and grants are category × action (see grants.md).

## Structure
- Path order is area, then the kind of thing, then its role: `media.tv.downloader`, `media.movies.downloader`, `media.audiobooks.downloader`, `media.tv.library`.
- Categories always allow nesting, to any depth.
- A grant on a parent covers its children: `media.tv:*` covers everything for TV.
- `*` works at any level: `media.*.downloader:*` covers every media downloader.
- A child inherits its parent's actions and can add its own.

## Plugins implement many categories
- A plugin declares every category it implements. Plex, for example, is `media.tv.player`, `media.movies.player`, `media.music.player`, and so on.
- Grants on any of those categories apply to that plugin's matching actions.

## Top-level areas
- Names are plural where that reads naturally.
- `media`, `home`, `network`, `systems`, `backups`, `secrets`, `identity`, `notifications`, `security`, `dev`, `models`.

## Actions
- Orca core defines one standard set of verbs shared by every category: `view`, `create`, `update`, `delete`, `start`, `stop`, `restart`, `backup`, `restore`, `logs`, `exec`.
- There is no `upgrade` verb (decided 2026-12-03). Installing a newer version is `update` with a `version` (or channel-latest) field; config, placement and version changes are all `update`.
- A category or plugin implements only the verbs it needs. A verb that isn't implemented is not offered, and nothing shows it.
- Categories add their own verbs only when no standard verb fits (e.g. `request`, `play`).
- Moving or migrating a workload or VM is `update` changing its placement target (decided 2026-12-03). There is no move verb; it produces a dry-run plan and is high-risk.
- `exec` is a last resort. An operation uses one of the other verbs unless none fits, and `exec` is used only when it is necessary.

## Risk
- The plugin declares each action's risk when that action is performed, so risk can depend on context (e.g. restarting an idle service vs one that is streaming).
- Orca core enforces whatever the plugin declares: a high-risk action needs step-up and is audited.
- Orca core sets a high-risk minimum that no plugin can lower, for: all of `secrets`; `identity` changes (grants, users, 2FA); `exec`; `restore`; and `delete` of data. Everything else uses the risk the plugin declares.

## Quality variants are instances, not categories
- 4K and 1080p are not separate categories. `media.tv.downloader` covers every TV downloader instance, both 4K and regular, and the same goes for movies.
- The user picks the target when they act: adding a show, downloading an episode or a movie routes to one instance, the other, or both.
- One command can target several instances. For example, adding a movie in 4K and 1080p at once adds it to both, and each is tracked separately.
- These are all valid: 4K only, 1080p only, or both. A grant on `media.movies.downloader` scoped to a collection (e.g. 4K) limits which instances the user can route to.

## Infrastructure
- `systems` covers machines and runtimes: `systems.host`, `systems.vm`, `systems.lxc`, `systems.container`, `systems.hypervisor` (Proxmox).
- A workstation is a `systems.host` with the `workstation` class (decided 2026-12-03). It has the same lifecycle and verbs as any host; the class turns on yield-to-user, idle sleep and wake rules, set by policy at fleet, then class, then member level. There is no separate workstation category.
- Storage belongs to the system it is on: `systems.host.mount`, `systems.host.share`. There is no separate `storage` area.
- Network services: `network.proxy` (Caddy), `network.dns`, `network.vpn`, `network.firewall`.

## Categories are capabilities
- A resource (e.g. the Plex LXC) exposes capabilities through its plugin, and each capability is a category orca defines (`media.tv.player`, `media.movies.player`, ...).
- Orca works with capabilities, not products. Something like "TV players" covers every resource exposing `media.tv.player`, whether that's Plex, Jellyfin or another source.
- How a given resource appears is not the point. What matters is which capabilities it exposes.
