# GNOME Application Properties

A native GTK4 / Libadwaita application properties editor for GNOME Shell and Zorin OS. Inspired by KDE Plasma and Windows Properties, with reversible changes and no modifications to system files.

**Version 0.2.0 — developer preview.** GNOME Shell 46 is the first target (Zorin OS 18). GNOME Shell and Zorin runtime testing is still required; the presence of a compatible API is not a test result.

## Features

- Adds **Properties** alongside the existing **App Details** when an application has a supported desktop ID. The original item is untouched.
- Native General, Advanced and History views, with icon preview and a GTK file picker.
- Change the base application name, description and icon (theme name or absolute path). No writes until Apply.
- Edit launch command (Exec), working directory (Path), TryExec, window class, Terminal, D-Bus activation and Categories. The desktop ID and launcher paths remain read-only. Advanced edits require an additional confirmation.
- Per-app undo and restore original, backed by a write-ahead journal. Existing local launchers are backed up, not deleted on restore.
- Browse installed applications from extension preferences or run the editor independently if a third-party menu does not expose the GNOME AppMenu.
- Independent of Zorin Taskbar Fisheye. Icon lookup, validation and file selection were adapted from that GPL-licensed project.

## Install

Requirements: GNOME Shell 46, GJS, GTK 4.10+ (Gtk.FileDialog), Libadwaita, zip. No sudo, Node.js or npm is required to install. On Zorin OS 18 / Ubuntu 24.04, missing runtime dependencies can be installed separately using the distribution package manager (gjs, gir1.2-gtk-4.0, gir1.2-adw-1, zip).

```bash
git clone https://github.com/criger/gnome-app-properties.git
cd gnome-app-properties
./install.sh
```

The installer checks the shell version and runtime dependencies, builds the extension ZIP, installs for the current user and enables the extension or queues activation for the next login. If the shell has not discovered the extension yet, log out and back in. It never restarts your desktop session or changes GNOME's global extension switch.

For updates:

```bash
git pull --ff-only
./install.sh
```

Log out and back in after an update to ensure GNOME loads the new JavaScript modules.

Right-click an app on the GNOME dash, application grid or compatible taskbar. Select **Properties**. Zorin's published taskbar inherits GNOME's AppMenu; the Zorin start menu may have a separate implementation. If Properties is not present, use the extension preferences and select **Browse installed applications**.

Standalone preview (no extension activation required):

```bash
gjs -m src/editor.js
gjs -m src/editor.js org.gnome.Software.desktop
```

## Advanced properties

Exec is a desktop-entry command, not an interactive shell command. The editor parses it and checks the executable without running it. Use absolute paths or executable names on PATH, double quotes for paths containing spaces, and valid field codes (e.g. %U, %F, %%). New/changed commands using deprecated or unknown field codes are rejected. Path must refer to an existing absolute directory when changed. TryExec must refer to an available executable. Terminal and D-Bus activation use a three-state selector (unset, false, true); unset removes the optional key. Categories use semicolon-delimited values, e.g. Utility;FileManager;. D-Bus activation requires application support; syntax validation alone cannot verify that a service exists or a launch will succeed. Existing unchanged launch fields are preserved. The editor never executes the entered command.

An advanced change can affect application launch, visibility or window grouping. Apply asks for confirmation and uses the same journal as icon changes. If a managed launcher is hidden from Gio's normal list, it can be accessed from the application browser via its managed history entry or by its desktop ID. Desktop ID, effective launcher path, override target and file existence are intentionally read-only.

Specification: https://specifications.freedesktop.org/desktop-entry/latest-single/

## Undo, rollback and uninstall

Open Properties > History. Undo last change restores the previous revision; Restore original reverts all managed changes for that app. When the editor originally created a local override, restoring removes it. If a local launcher already existed, its prior bytes are restored.

The editor respects XDG directories:
- Local launchers: `$XDG_DATA_HOME/applications` (default `~/.local/share/applications`).
- Journal: `$XDG_STATE_HOME/gnome-app-properties` (default `~/.local/state/gnome-app-properties`).

The journal contains launcher contents, including command lines, and is local only. Keep it until you are certain you no longer need rollback. Do not publish it. Each save records the original local file or its absence, plus the intended new contents, before any launcher write.

Disable the extension to remove the menu entry without reverting explicitly saved launcher changes:

```bash
gnome-extensions disable app-properties@criger.github.io
```

Restore any desired launchers before uninstalling, or use the standalone editor from the cloned repo afterward.

```bash
./uninstall.sh
```

No sudo, package modifications or system desktop file writes are required. The editor will refuse to overwrite a launcher changed externally. If a process crashes while holding a journal lock, close all editor processes, inspect the journal, and remove only the corresponding empty `.lock` directory under the state directory before retrying. Never remove a lock while a writer is active.

## Safety model and limitations

- Menu injection is scoped to AppMenu.open and removed on disable; extension-owned items are destroyed. Other extensions that hook the same method may need compatibility testing.
- GTK UI and disk operations run outside GNOME Shell in a separate GJS process.
- Save reads the effective desktop file via Gio.DesktopAppInfo. Only the explicitly editable fields in General and Advanced are changed. Other fields, localized variants, comments and actions are preserved by targeted text replacement. Existing translations can override the base name/description.
- A local launcher shadows the entire packaged entry, including future packaged updates. Restore original exposes the current system version again if no local launcher existed before.
- Writes use an etag for existing files and a same-directory temporary file with a no-overwrite move for new files. A per-app lock coordinates editor instances, and the journal detects interrupted changes. External programs do not honor this lock: conflict checks reduce but cannot eliminate all filesystem races (notably deletion).
- No support yet for nested user-local desktop IDs, non-UTF-8 files, symbolic-link local launchers, unsupported IDs or launchers larger than 128 KiB. Refusal is preferred to guessing.
- Icons are referenced rather than copied; do not move/delete your custom icon file. Existing Fisheye overrides may still take precedence on that taskbar. Shell icon caching and running app icons may require restarting the app or session.
- Package/source labels are inferred from paths and are not a package-manager audit. Global restore and localization editing are intentionally deferred.
- Journal stores up to 100 active revisions per app. No automatic backups are pruned while needed for rollback.

## Development

```text
extension.js        Shell menu integration
prefs.js            Fallback application browser launcher
src/editor.js                 GTK4/Adwaita composition and lifecycle
src/views/                   Focused General, Advanced, History and picker views
src/properties-controller.js  Apply, confirmation, navigation and rollback
src/fields.js                 Editable field definitions and pure validation
src/icons.js                  Reused icon lookup and selection
src/validation.js             Gio/GLib validation without GTK
src/core.js                   Pure desktop patch and rollback planning
src/store.js                  Application use case and transaction orchestration
src/*-repository.js           Launcher, file and journal persistence
test/core.test.js   Node unit tests
install.sh          Install / update for the current user
uninstall.sh        Remove integration, retain launcher backups
scripts/            Checks and extension packaging
```

Run `bash scripts/check.sh`. On a machine with GJS and GTK4, also run `bash scripts/test-integration.sh` to exercise actual launcher and journal operations in isolated XDG directories. No real launchers are used. See [manual test plan](docs/TESTING.md) before using the preview on important launchers.

## License

GPL-3.0-or-later. Icon handling adapted from [Zorin OS Fisheye Taskbar](https://github.com/criger/zorinos-fisheye-taskbar/blob/main/icon-preferences.js), copyright Cristhian Gertner.
