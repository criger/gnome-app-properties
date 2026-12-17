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
