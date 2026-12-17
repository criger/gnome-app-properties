// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';

// Safe to import from either Shell or preferences: no GTK dependencies.
export function launchEditor(directory, id = null)
{
    const path = directory.get_child('src').get_child('editor.js').get_path();
    const argv = ['gjs', '-m', path];
    if (id !== null)
        argv.push(id);
    return Gio.Subprocess.new(argv, Gio.SubprocessFlags.NONE);
}
