#!/usr/bin/env bash
# Runs inside the orca dev container: fetch crates, or build, run and rebuild
# orca and the plugins mounted under /plugins.
set -euo pipefail

export HOME=/state CARGO_HOME=/cache/cargo CARGO_TARGET_DIR=/cache/target CARGO_INCREMENTAL=1
export RUSTUP_TOOLCHAIN="${RUST_VERSION:?set by the rust image}"
export ORCA_BUILD_SHA=dev RUSTFLAGS='-C linker=clang -C link-arg=-fuse-ld=mold'
port=13000
socket=/socket/orca.sock
say() { echo "[orca dev] $*"; }

# Plugins name orca by git URL; build them against the mounted checkout instead.
against_checkout=()
for crate in orca:orca orca-plugin-toolkit:plugin-toolkit orca-plugin-toolkit-build:plugin-toolkit-build; do
  against_checkout+=(--config "patch.\"https://github.com/argyle-labs/orca\".${crate%%:*}.path=\"/src/projects/${crate#*:}\"")
done
export CARGO_REGISTRIES_GITEA_INDEX=sparse+https://gitea.scottkey.me/api/packages/argyle-labs/cargo/
plugins() { find /plugins -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null | sort; }

# The lock file changes with the patch, so a plugin builds from a copy.
copy_plugin() {
  mkdir -p "/cache/plugins/$1"
  rsync -a --delete --exclude /target --exclude /.git --exclude /Cargo.lock "/plugins/$1/" "/cache/plugins/$1/"
  [ -e "/cache/plugins/$1/Cargo.lock" ] || cp "/plugins/$1/Cargo.lock" "/cache/plugins/$1/" 2>/dev/null || true
}

cd /src
if [ "${1:-}" = fetch ]; then
  cargo fetch --locked
  for plugin in $(plugins); do
    copy_plugin "$plugin"
    (cd "/cache/plugins/$plugin" && cargo fetch "${against_checkout[@]}") || say "$plugin: could not fetch its crates"
  done
  say "crates ready"
  exit
fi

build() { cargo build --offline --locked -p orca-server --bin orca; }

# A plugin that fails to build keeps its last good program.
build_plugins() {
  local plugin dir=/state/.orca/plugins
  mkdir -p "$dir"
  for plugin in $(plugins); do
    copy_plugin "$plugin"
    if (cd "/cache/plugins/$plugin" &&
      CARGO_TARGET_DIR=/cache/target-plugins cargo build --offline --bin "$plugin" "${against_checkout[@]}"); then
      cp "/cache/target-plugins/debug/$plugin" "$dir/.$plugin.next"
      mv "$dir/.$plugin.next" "$dir/$plugin"
      say "plugin $plugin built"
    else
      say "plugin $plugin failed to build"
    fi
  done
  for program in "$dir"/*; do
    [ -f "$program" ] && [ ! -d "/plugins/$(basename "${program%.tool_calls.json}")" ] && rm -f "$program"
  done
  return 0
}

answers() { curl -sS -m 2 -o /dev/null --unix-socket "$socket" http://localhost/version.json 2>/dev/null; }

uuid7() {
  local hex
  hex="$(printf '%012x' "$(date +%s%3N)")7$(od -An -N9 -tx1 /dev/urandom | tr -d ' \n')"
  echo "${hex:0:8}-${hex:8:4}-${hex:12:4}-8${hex:16:3}-${hex:19:12}"
}

sign_up() {
  local token=/state/.orca/bootstrap-token reply
  [ -s "$token" ] || return 0
  reply="$(curl -sS -m 20 -w '\n%{http_code}' --unix-socket "$socket" -H 'content-type: application/json' \
    -d "{\"username\":\"dev\",\"password\":\"devdevdev\",\"token\":\"$(cat "$token")\"}" \
    "http://localhost/v1/users/$(uuid7)/bootstrap")"
  case "${reply##*$'\n'}" in
    2??) say "created user dev / devdevdev" ;;
    *) say "could not create the dev user: $reply" ;;
  esac
}

pid=""
stop() {
  [ -z "$pid" ] || { kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; }
  pid=""
}
start() {
  cp "$CARGO_TARGET_DIR/debug/orca" /state/orca
  env -i PATH=/usr/bin:/bin HOME=/state ORCA_HOME=/state/.orca ORCA_LOG="${ORCA_LOG:-warn,orca=info}" \
    ORCA_HTTP_PORT=$port ORCA_HTTPS_PORT=13443 ORCA_MESH_PORT=13002 ORCA_DEV=1 ORCA_DEV_OVERLAY=1 \
    /state/orca daemon --port $port &
  pid=$!
  for _ in $(seq 60); do
    if answers; then sign_up; say "ready"; return; fi
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.5
  done
  say "orca did not start"
}
fingerprint() {
  find "$@" -name target -prune -o -name .git -prune -o -type f ! -name '*.md' -printf '%T@ %p\n' | sort | cksum
}
orca_state() { fingerprint projects Cargo.toml Cargo.lock; }
plugin_state() { if [ -d /plugins ]; then fingerprint /plugins; fi; }

trap 'stop; exit 0' INT TERM
rm -f "$socket"
# While orca restarts, requests wait for it instead of failing.
socat "UNIX-LISTEN:$socket,fork,mode=0600" "TCP:127.0.0.1:$port,retry=60,interval=0.5" 2>/dev/null &

orca_seen="$(orca_state)" plugins_seen="$(plugin_state)"
say "building (the first build takes several minutes)"
if build; then build_plugins; start; else say "build failed; waiting for a change"; fi
while sleep 2; do
  orca_now="$(orca_state)" plugins_now="$(plugin_state)"
  if [ "$orca_now" != "$orca_seen" ]; then
    say "orca changed; rebuilding"
    orca_seen="$orca_now" plugins_seen="$plugins_now"
    if ! build; then say "build failed; still running the last good build"; continue; fi
  elif [ "$plugins_now" != "$plugins_seen" ]; then
    say "a plugin changed; rebuilding"
    plugins_seen="$plugins_now"
  else
    continue
  fi
  build_plugins
  stop
  start
done
