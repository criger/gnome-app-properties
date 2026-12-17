# Changelog

## 0.1.0 — developer preview
- Add non-destructive Properties menu item and native three-tab editor.
- Reuse Fisheye icon handling.
- Add local-only changes, journal, undo and restore original.
- Add standalone browser, package script and tests.
- Restrict launch-related fields to read-only pending runtime validation.
- Add current-user installation, update and uninstall scripts with shell/API preflight and deferred activation.

### Runtime fixes
- Replace non-introspectable GLib.KeyFile.has_key with get_string and typed missing-key handling. Add regression assertions for optional launcher fields.

## 0.2.0 — advanced editing and maintainability
- Enable Exec, Path, TryExec, StartupWMClass, Terminal, DBusActivatable and Categories with explicit confirmation, validation and the existing rollback journal.
- Separate focused views, controller, field rules, validation, use case and repositories. Apply Allman formatting to changed JavaScript.
- Keep launcher identity read-only; include managed launcher IDs in recovery browser.
- Add regression tests and fail-fast syntax checking including integration files. No new runtime dependencies.
- GNOME/GJS runtime verification remains pending.
