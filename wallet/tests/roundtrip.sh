#!/bin/sh
# Run from the repo root after cargo build (or pass an absolute binary path).
set -eu
umask 077
binary=${1:-wallet/target/debug/kaspaturbo-wallet}
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
openssl rand -hex 32 > "$scratch/password"
openssl rand -hex 32 > "$scratch/other"
address=$("$binary" create "$scratch/store" "$scratch/password" </dev/null)
case "$address" in kaspatest:*) ;; *) exit 1 ;; esac
if "$binary" create "$scratch/store" "$scratch/password" </dev/null; then exit 1; fi
if "$binary" address "$scratch/store" "$scratch/other" </dev/null; then exit 1; fi
if "$binary" address "$scratch/store" "$scratch/missing" </dev/null; then exit 1; fi
reopened=$("$binary" address "$scratch/store" "$scratch/password" </dev/null)
test "$address" = "$reopened"
echo 'OK: same TN10 address after restart; duplicate and invalid inputs refused.'
