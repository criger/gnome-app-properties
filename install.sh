#!/usr/bin/env bash
# Install Application Properties for the current user; never modify system files.
set -euo pipefail
cd "$(dirname "$0")"
uuid='app-properties@criger.github.io'

die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
if [[ $EUID -eq 0 ]]; then die 'Run as your desktop user, without sudo.'; fi
if [[ $# -ne 0 ]]; then die 'Usage: ./install.sh'; fi
for cmd in gnome-shell gnome-extensions gjs zip; do
    command -v "$cmd" >/dev/null || die "Missing dependency: $cmd. See README.md."
done
version="$(gnome-shell --version)"
[[ $version =~ ^GNOME[[:space:]]Shell[[:space:]]46([.]|$) ]] || die "Unsupported shell: $version (this preview targets GNOME 46)."
# Validate the installed GI libraries without starting a GUI or modifying settings.
gjs -c '
imports.gi.versions.Gtk = "4.0";
imports.gi.versions.Adw = "1";
const {Gtk, Adw, Gio, GLib} = imports.gi;
if (!Gtk.FileDialog || !Adw.EntryRow || !Adw.MessageDialog ||
    !Gio.DesktopAppInfo || !GLib.get_user_state_dir)
    throw Error("Required GTK4/Libadwaita/Gio APIs are unavailable");
' || die 'GTK 4.10+, Libadwaita and GJS desktop APIs are required.'

archive="$(bash scripts/package.sh)"
target="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
updating=0
if [[ -e "$target" || -L "$target" ]]; then
    [[ -d "$target" && ! -L "$target" ]] || die "Refusing unusual installation target: $target"
    # A running Shell caches JS modules. Disable before replacing an existing copy.
    updating=1
    if gnome-extensions info "$uuid" >/dev/null 2>&1; then
        gnome-extensions disable "$uuid" || die 'Could not disable existing extension.'
    fi
fi

printf 'Installing %s for the current user...\n' "$uuid"
gnome-extensions install --force "$archive"
[[ -f "$target/metadata.json" && -f "$target/src/editor.js" ]] ||
    die 'Extension files were not found after installation.'

# Newly installed extensions are not always discovered by a running Shell.
# Queue only our UUID for the next login; do not change any other extensions
# or the global disable-user-extensions switch.
queue_enable() {
    gjs -c '
    const {Gio} = imports.gi;
    const id = "app-properties@criger.github.io";
    const settings = new Gio.Settings({schema_id:"org.gnome.shell"});
    const enabled = settings.get_strv("enabled-extensions");
    const disabled = settings.get_strv("disabled-extensions");
    if (!enabled.includes(id)) {
        if (!settings.is_writable("enabled-extensions") ||
            !settings.set_strv("enabled-extensions", [...enabled,id]))
            throw Error("Could not queue extension activation");
    }
    if (disabled.includes(id)) {
        if (!settings.is_writable("disabled-extensions") ||
            !settings.set_strv("disabled-extensions", disabled.filter(x=>x!==id)))
            throw Error("Could not remove the explicit disable for this extension");
    }
    Gio.Settings.sync();
    if (settings.get_boolean("disable-user-extensions"))
        print("Note: GNOME user extensions are globally disabled; enable them manually.");
    '
}

# On an update, do not rely on the running Shell using the new JS code.
if [[ $updating -eq 1 ]] || ! gnome-extensions info "$uuid" >/dev/null 2>&1; then
    queue_enable
    printf '\nInstalled. Log out and back in to load the new code.\n'
elif gnome-extensions enable "$uuid"; then
    info="$(LC_ALL=C gnome-extensions info "$uuid")"
    printf '%s\n' "$info"
    if grep -Eq 'State:[[:space:]]*(ERROR|OUT OF DATE)' <<<"$info"; then
        die 'GNOME reported an extension error. See journalctl --user -b -o cat.'
    fi
    printf '\nInstalled. If Properties is not visible yet, log out and back in.\n'
else
    queue_enable
    printf '\nInstalled; activation queued. Log out and back in.\n'
fi
printf 'Right-click an application and select Properties (App Details remains unchanged).\n'
printf 'Inspect status: gnome-extensions info %s\n' "$uuid"
printf 'Remove integration: ./uninstall.sh\n'
