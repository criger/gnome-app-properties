// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {hasAdvancedChanges, validateLaunchCombination} from './fields.js';

export function imageFileError(path)
{
    if (!GLib.path_is_absolute(path))
        return 'Use an absolute file path (starting with /).';

    const file = Gio.File.new_for_path(path);

    if (!file.query_exists(null))
        return 'That icon file does not exist.';

    try
    {
        const info = file.query_info(
            'standard::type,standard::content-type',
            Gio.FileQueryInfoFlags.NONE, null);

        if (info.get_file_type() !== Gio.FileType.REGULAR)
            return 'Choose a regular image file.';

        const type = info.get_content_type() ?? '';

        if (!type.startsWith('image/') &&
            !['application/x-ico', 'application/ico'].includes(type))
        {
            return 'Choose an image file, for example PNG, SVG or WebP.';
        }
    }
    catch (error)
    {
        return 'Cannot read the selected icon file.';
    }

    return '';
}

function requireExecutable(program, label)
{
    const resolved = GLib.find_program_in_path(program);
    if (!resolved || !GLib.file_test(resolved, GLib.FileTest.IS_REGULAR) ||
        !GLib.file_test(resolved, GLib.FileTest.IS_EXECUTABLE))
        throw new Error(label + ' executable is not available: ' + program);
}

export function validateLauncherChanges(id, current, changes)
{
    const values = {...current, ...changes};

    if (Object.hasOwn(changes, 'Icon') && changes.Icon)
    {
        if (GLib.path_is_absolute(changes.Icon))
        {
            const error = imageFileError(changes.Icon);
            if (error)
                throw new Error(error);
        }
        else if (!/^[A-Za-z0-9_.@+-]+$/.test(changes.Icon))
            throw new Error('Use a theme icon name or an absolute image path.');
    }

    if (!hasAdvancedChanges(changes))
        return;

    if (Object.hasOwn(changes, 'Exec') || Object.hasOwn(changes, 'DBusActivatable'))
        validateLaunchCombination(values);

    if (Object.hasOwn(changes, 'Exec') && changes.Exec)
    {
        // Parse arguments only. Never execute the command during validation.
        const [ok, args] = GLib.shell_parse_argv(changes.Exec);
        if (!ok || !args.length || args[0].includes('=') || args[0].includes('%'))
            throw new Error('Exec must start with an executable name or absolute path.');
        if (args[0].includes('/') && !GLib.path_is_absolute(args[0]))
            throw new Error('Use an absolute executable path or a program name.');
        requireExecutable(args[0], 'Exec');
    }

    if (Object.hasOwn(changes, 'TryExec') && changes.TryExec)
        requireExecutable(changes.TryExec, 'TryExec');

    if (Object.hasOwn(changes, 'Path') && changes.Path &&
        !GLib.file_test(changes.Path, GLib.FileTest.IS_DIR))
        throw new Error('Working directory does not exist.');

    if (changes.DBusActivatable === 'true' &&
        !Gio.Application.id_is_valid(id.slice(0, -'.desktop'.length)))
        throw new Error('D-Bus activation requires a valid application ID.');
}
