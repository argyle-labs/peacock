#!/bin/sh
# Runs inside the Peacock dev container: install, generate the client, serve.
set -eu
export HOME=/tmp npm_config_cache=/tmp/npm npm_config_update_notifier=false
cd /peacock/ui

lock="$(cksum package-lock.json)"
if [ "$(cat node_modules/.dev-lock 2>/dev/null || true)" != "$lock" ]; then
  npm ci --no-audit --no-fund
  echo "$lock" >node_modules/.dev-lock
fi

generate() { npm run gen -w @peacock/app; }
generate
(
  seen="$(cksum "$ORCA_SPEC_FILE")"
  while sleep 2; do
    now="$(cksum "$ORCA_SPEC_FILE" 2>/dev/null)" || continue
    [ "$now" != "$seen" ] || continue
    seen="$now"
    echo "[peacock dev] orca's API changed; regenerating the client"
    generate || true
  done
) &

trap 'kill 0' INT TERM
while :; do
  npm run dev -w @peacock/app -- --host 0.0.0.0 &
  wait "$!" || true
  echo "[peacock dev] the dev server stopped; restarting it"
  sleep 1
done
