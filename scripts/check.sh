#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run check
npm test
for script in install.sh uninstall.sh scripts/*.sh; do bash -n "$script"; done
