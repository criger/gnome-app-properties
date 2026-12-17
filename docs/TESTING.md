# Preview acceptance checklist

Run on a disposable VM or test account first. Keep a copy of any existing local launcher used for tests.

## Menu integration
- Enable and disable the extension while GNOME is running; App Details and all original menu actions remain intact.
- Right-click GNOME app grid, dash, Zorin Taskbar and Zorin start menu. Record which surfaces expose Properties.
- Reopen an existing menu, change app, and repeat enable/disable five times. No duplicate entries or stale entries; no Shell errors.
- Repeat with Fisheye enabled and disabled, on Wayland and Xorg where available.
- Window-backed apps without a desktop entry must not offer Properties.

## Properties
- Open apt-installed app, Flatpak export, Chrome PWA, AppImage launcher and manually installed app where available.
- Read General, Advanced and History. Cancel without saving and verify file hashes unchanged.
- With a disposable launcher, change all seven Advanced fields. Verify explicit confirmation, Cancel leaves files untouched, and Apply changes only targeted keys. Test launch manually; the editor itself never executes Exec.
- Verify unset/false/true boolean choices and semicolon-delimited Categories. Reject nonexistent executable, invalid field code, relative or missing working directory and malformed boolean.
- Test D-Bus activation only with a compatible test application. Confirm grouping and pinning after changing StartupWMClass.
- Test undo and restore of Advanced changes and access to managed history when launcher is no longer visible.
- Select PNG and SVG; reject a non-image, missing file and invalid theme/path. Apply only on explicit click.
- Change base name and description, with localized entries and Desktop Actions present. Verify other bytes remain unchanged.
- Check launch, pinning and app grouping. Check icon refresh on app grid and taskbar.
- Confirm that a Fisheye-specific override remains independent.

## Rollback
- For a system launcher with no local copy, save then restore: local override must be removed, original system file hash unchanged.
- For a pre-existing local PWA launcher, save then restore: original local file bytes must match.
- Make two saves, undo once, then restore. Check history.
- Modify the local launcher externally after saving: editor must refuse both save and rollback.
- Open two dialogs for one application; save in one and verify stale dialog cannot overwrite.
- Simulate a pending journal with target equal to before/after; verify recovery on next mutation. Divergence must refuse.
- Verify symlink local launcher and nested local launcher are rejected.
- Disable/uninstall extension; explicitly saved changes remain, menu item disappears. Restore using standalone editor.

## Status
Pure JavaScript logic and controller tests are included. Runtime verification of the 0.2.0 changes is pending. Run npm test and syntax checks locally. Run scripts/test-integration.sh to exercise real Gio persistence with disposable fixtures. Full GJS/GTK and GNOME Shell integration has not been executed in the authoring environment. Do not claim runtime verification until these checks pass.
