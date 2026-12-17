// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {assertDesktopId} from './core.js';
import {EDITABLE_KEYS} from './fields.js';
import {checkDir, encode, pathFor, read, MAX_LAUNCHER_BYTES, ensureDir, writeAtomic} from './file-repository.js';

const GROUP = 'Desktop Entry';
const DATA = pathFor(GLib.get_user_data_dir(), 'applications');

export function parse(text)
{
    const key = new GLib.KeyFile();
    key.load_from_bytes(new GLib.Bytes(encode(text)),
        GLib.KeyFileFlags.KEEP_COMMENTS | GLib.KeyFileFlags.KEEP_TRANSLATIONS);
    if (key.get_string(GROUP, 'Type') !== 'Application')
        throw new Error('Only application launchers are supported.');
    return key;
}

// g_key_file_has_key is not introspectable. Only missing optional keys are ignored.
export function value(key, name)
{
    try
    {
        return key.get_string(GROUP, name);
    }
    catch (error)
    {
        if (error.matches?.(GLib.KeyFileError, GLib.KeyFileError.KEY_NOT_FOUND))
            return '';
        throw error;
    }
}

/** @typedef {{id:string,target:string,source:string,src:object,local:object,values:Record<string,string>,serializedIcon:string,displayName:string}} LauncherSnapshot */

export function loadLauncher(id)
{
    assertDesktopId(id);
    checkDir(DATA);
    const target = pathFor(DATA, id);
    const local = read(target);
    let app = Gio.DesktopAppInfo.new(id);
    let source = app?.get_filename();

    if (source?.startsWith(DATA + '/') && source !== target)
        throw new Error('Nested local launcher paths are read-only in this version.');

    if (local.text !== null)
    {
        // A launcher may disappear from Gio's visible list (e.g. removed TryExec).
        // Keep its local desktop-ID recoverable without executing it.
        if (source !== target)
            app = Gio.DesktopAppInfo.new_from_filename(target);
        source = target;
    }
    if (!source)
        throw new Error('No desktop launcher was found for ' + id);

    const src = source === target ? local : read(source, MAX_LAUNCHER_BYTES, true);
    if (src.text === null)
        throw new Error('Launcher no longer exists.');

    const key = parse(src.text);
    const values = Object.fromEntries(EDITABLE_KEYS.map(name => [name, value(key, name)]));
    return {
        id, target, source, src, local, values,
        serializedIcon: app?.get_icon()?.to_string() ?? values.Icon,
        displayName: app?.get_display_name() ?? (values.Name || id),
    };
}

export function saveLauncher(snapshot, text)
{
    ensureDir(DATA);
    writeAtomic(snapshot.target, text, snapshot.local);
}

export function installationLabel(snapshot)
{
    const path = snapshot.source;
    if (path.includes('/flatpak/'))
        return 'Flatpak export';
    if (path.includes('/snapd/') || path.includes('/snap/'))
        return 'Snap export';
    if (snapshot.values.Exec.includes('.AppImage'))
        return 'AppImage (inferred)';
    if (path.startsWith(DATA + '/'))
        return 'User-local launcher';
    if (path.startsWith('/usr/share/'))
        return 'System launcher (package type unverified)';
    return 'Other launcher';
}
