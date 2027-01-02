#!/usr/bin/env bash
# Peacock with hot reload against a throwaway orca built from source, in
# rootless Podman containers. Open http://localhost:12004, sign in dev / devdevdev.
#
#   tools/dev/dev.sh           start, following the logs (Ctrl-C stops)
#   tools/dev/dev.sh up kavita mikrotik
#                              also build and load these plugins, from repos
#                              beside this one, and reload them when they change
#   tools/dev/dev.sh down      stop
#   tools/dev/dev.sh reset     stop and empty orca's state; builds are kept
#
# ORCA_CHECKOUT  orca checkout to build (default: ../orca beside this repo)
# PLUGINS_DIR    where the plugin repos are (default: beside this repo)
# ORCA_NETWORK=1 let orca and its plugins reach the network; off by default
# ORCA_URL       use a running orca instead, e.g. https://orca.example:12443
# PEACOCK_DEV_NAME, PEACOCK_DEV_PORT
#                run a second copy beside the first (default: peacock-dev, 12004)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

[ -z "${ORCA_CHECKOUT:-}" ] || ORCA_CHECKOUT="$(cd "$OLDPWD" && cd "$ORCA_CHECKOUT" && pwd)"
export ORCA_CHECKOUT

command="${1:-up}"
[ $# -eq 0 ] || shift
plugins_dir="${PLUGINS_DIR:-../../..}"
name="${PEACOCK_DEV_NAME:-peacock-dev}"
[ -z "${PLUGINS_DIR:-}" ] || plugins_dir="$(cd "$OLDPWD" && cd "$PLUGINS_DIR" && pwd)"

# Compose cannot list mounts from a variable, so they go in a generated file.
{
  echo "services:"
  for service in orca-crates orca; do
    echo "  $service:"
    [ "$service" = orca-crates ] || [ -z "${ORCA_NETWORK:-}" ] || echo "    network_mode: pasta"
    echo "    environment: { PEACOCK_DEV: '1' }"
    [ $# -eq 0 ] || echo "    volumes:"
    for plugin in "$@"; do
      [ -f "$plugins_dir/$plugin/Cargo.toml" ] || { echo "no plugin repo at $plugins_dir/$plugin" >&2; exit 1; }
      echo "      - $(cd "$plugins_dir/$plugin" && pwd):/plugins/$plugin:ro"
    done
  done
} >.generated.yaml

# podman-compose ignores cgroup_parent, so the machine's build limit is passed here.
compose() {
  podman-compose -p "$name" --podman-run-args=--cgroup-parent=builds.slice -f compose.yaml -f .generated.yaml "$@"
}

case "$command" in
  up)
    services=()
    [ -z "${ORCA_URL:-}" ] || services=(--no-deps peacock)
    compose up --build "${services[@]}"
    ;;
  down) compose down ;;
  reset)
    compose down
    podman volume rm --force "${name}_orca-state"
    ;;
  *) echo "usage: tools/dev/dev.sh [up [plugin...]|down|reset]" >&2; exit 2 ;;
esac
