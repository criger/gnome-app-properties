#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
archive="dist/app-properties@criger.github.io.shell-extension.zip"
rm -f "$archive"
zip -q -r "$archive" metadata.json extension.js prefs.js src LICENSE
printf '%s\n' "$archive"
