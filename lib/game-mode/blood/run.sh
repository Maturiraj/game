#!/usr/bin/env bash
set -euo pipefail
if [[ $# -eq 0 ]]; then set -- lib/game-mode/seeded.ts; fi
original="$(realpath "${1:?Navedite putanju do izvorne datoteke}")"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$(dirname "$0")"
blood check
blood lint
blood build --release -o "$tmp/port-test"
PORT_BIN="$tmp/port-test" node check.cjs "$original"
