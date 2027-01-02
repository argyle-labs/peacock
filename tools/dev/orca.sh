#!/usr/bin/env bash
# Runs inside the orca dev container: fetch crates, or build, run and rebuild.
set -euo pipefail

export HOME=/state CARGO_HOME=/cache/cargo CARGO_TARGET_DIR=/cache/target CARGO_INCREMENTAL=1
export RUSTUP_TOOLCHAIN="${RUST_VERSION:?set by the rust image}"
export ORCA_BUILD_SHA=dev RUSTFLAGS='-C linker=clang -C link-arg=-fuse-ld=mold'
port=13000
socket=/socket/orca.sock
say() { echo "[orca dev] $*"; }

cd /src
if [ "${1:-}" = fetch ]; then
  cargo fetch --locked
  say "crates ready"
  exit
fi

build() { cargo build --offline --locked -p orca-server --bin orca; }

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
  find projects Cargo.toml Cargo.lock \( -name '*.rs' -o -name '*.toml' -o -name '*.sql' -o -name Cargo.lock \) \
    -printf '%T@ %p\n' | sort | cksum
}

trap 'stop; exit 0' INT TERM
rm -f "$socket"
socat "UNIX-LISTEN:$socket,fork,mode=0600" "TCP:127.0.0.1:$port" 2>/dev/null &

seen="$(fingerprint)"
say "building (the first build takes several minutes)"
if build; then start; else say "build failed; waiting for a change"; fi
while sleep 2; do
  now="$(fingerprint)"
  [ "$now" != "$seen" ] || continue
  seen="$now"
  say "Rust changed; rebuilding"
  if build; then stop; start; else say "build failed; still running the last good build"; fi
done
