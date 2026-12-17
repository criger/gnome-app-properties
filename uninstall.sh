#!/usr/bin/env bash
set -euo pipefail
uuid='app-properties@criger.github.io'
if [[ $EUID -eq 0 ]]; then echo 'Run without sudo.' >&2; exit 1; fi
command -v gnome-extensions >/dev/null || { echo 'gnome-extensions is required.' >&2; exit 1; }
if gnome-extensions info "$uuid" >/dev/null 2>&1; then
    gnome-extensions disable "$uuid"
fi
gnome-extensions uninstall "$uuid"
printf 'Extension removed. Log out and back in if the menu has not refreshed.\n'
printf 'Saved launcher changes and backups are deliberately retained.\n'
printf 'To restore them, run gjs -m src/editor.js from the repository and use History.\n'
