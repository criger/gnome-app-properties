// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const MAX_LAUNCHER_BYTES = 131072;
export const MAX_JOURNAL_BYTES = 64 * 1024 * 1024;
export const file = path => Gio.File.new_for_path(path);
export const encode = text => new TextEncoder().encode(text);
export const pathFor = (dir, name) => GLib.build_filenamev([dir, name]);
export const notFound = error => error.matches?.(Gio.io_error_quark(), Gio.IOErrorEnum.NOT_FOUND);

/** @typedef {{text: string|null, etag: string|null}} FileRevision */

export function read(path, limit = MAX_LAUNCHER_BYTES, follow = false)
{
    const f = file(path);
    let info;
    try
    {
        info = f.query_info('standard::type,standard::size',
            follow ? Gio.FileQueryInfoFlags.NONE : Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    }
    catch (error)
    {
        if (notFound(error))
            return {text: null, etag: null};
        throw error;
    }
    if (info.get_file_type() !== Gio.FileType.REGULAR)
        throw new Error('Not a regular file: ' + path);
    if (info.get_size() > limit)
        throw new Error('File exceeds safety limit: ' + path);

    const [ok, bytes, etag] = f.load_contents(null);
    if (!ok || bytes.length > limit)
        throw new Error('Cannot safely read: ' + path);

    const text = new TextDecoder().decode(bytes);
    const roundtrip = encode(text);
    if (roundtrip.length !== bytes.length || !roundtrip.every((byte, i) => byte === bytes[i]) ||
        text.includes('\0'))
        throw new Error('Unsupported text encoding: ' + path);

    return {text, etag};
}

export function checkDir(path)
{
    try
    {
        const info = file(path).query_info('standard::type', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
        if (info.get_file_type() !== Gio.FileType.DIRECTORY)
            throw new Error('Refusing non-directory or symlink: ' + path);
    }
    catch (error)
    {
        if (!notFound(error))
            throw error;
    }
}

export function ensureDir(path)
{
    checkDir(path);
    if (GLib.mkdir_with_parents(path, 0o700) !== 0)
        throw new Error('Cannot create ' + path);
    checkDir(path);
}

export function writeAtomic(path, text, expected, privateFile = false)
{
    const f = file(path);
    const current = read(path, privateFile ? MAX_JOURNAL_BYTES : MAX_LAUNCHER_BYTES);
    if (current.text !== expected.text || current.etag !== expected.etag)
        throw new Error('File changed since it was read: ' + path);

    if (text === null)
    {
        if (current.text !== null)
            f.delete(null);
        return;
    }

    if (current.text !== null)
    {
        if (!current.etag)
            throw new Error('Cannot obtain file revision: ' + path);
        f.replace_contents(encode(text), current.etag, false,
            privateFile ? Gio.FileCreateFlags.PRIVATE : Gio.FileCreateFlags.NONE, null);
        return;
    }

    // Publish new files without overwriting an existing target.
    const tmp = f.get_parent().get_child('.app-properties-' + GLib.uuid_string_random() + '.tmp');
    try
    {
        tmp.replace_contents(encode(text), null, false, Gio.FileCreateFlags.PRIVATE, null);
        tmp.move(f, Gio.FileCopyFlags.NONE, null, null);
    }
    finally
    {
        if (tmp.query_exists(null))
            tmp.delete(null);
    }
}
