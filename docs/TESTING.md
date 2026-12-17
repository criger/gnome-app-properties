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
Pure JavaScript patch and rollback logic has been exercised in code mode. Run npm test and syntax checks locally. Run scripts/test-integration.sh to exercise real Gio persistence with disposable fixtures. Full GJS/GTK and GNOME Shell integration has not been executed in the authoring environment. Do not claim runtime verification until these checks pass.
