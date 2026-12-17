#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --check extension.js
node --check prefs.js
# pipefail propagates both find failures and the first failing node check.
find src test integration -type f -name '*.js' -print0 |
    while IFS= read -r -d '' source; do
        node --check "$source" || exit $?
    done
