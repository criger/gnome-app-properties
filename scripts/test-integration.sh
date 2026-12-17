#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
export XDG_DATA_HOME="$tmp/user"
export XDG_DATA_DIRS="$tmp/system"
export XDG_STATE_HOME="$tmp/state"
mkdir -p "$XDG_DATA_HOME/applications" "$XDG_DATA_DIRS/applications" "$XDG_STATE_HOME"
gjs -m integration/store.js
