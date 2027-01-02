#!/usr/bin/env bash
# Peacock with hot reload against a throwaway orca built from source, in
# rootless Podman containers. Open http://localhost:12004, sign in dev / devdevdev.
#
#   tools/dev/dev.sh           start, following the logs (Ctrl-C stops)
#   tools/dev/dev.sh down      stop
#   tools/dev/dev.sh reset     stop and empty orca's state; builds are kept
#
# ORCA_CHECKOUT  orca checkout to build (default: ../orca beside this repo)
# ORCA_URL       use a running orca instead, e.g. https://orca.example:12443
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

[ -z "${ORCA_CHECKOUT:-}" ] || ORCA_CHECKOUT="$(cd "$OLDPWD" && cd "$ORCA_CHECKOUT" && pwd)"
export ORCA_CHECKOUT

# podman-compose ignores cgroup_parent, so the machine's build limit is passed here.
compose() { podman-compose --podman-run-args=--cgroup-parent=builds.slice -f compose.yaml "$@"; }

case "${1:-up}" in
  up)
    services=()
    [ -z "${ORCA_URL:-}" ] || services=(--no-deps peacock)
    compose up --build "${services[@]}"
    ;;
  down) compose down ;;
  reset)
    compose down
    podman volume rm --force peacock-dev_orca-state
    ;;
  *) echo "usage: tools/dev/dev.sh [up|down|reset]" >&2; exit 2 ;;
esac
