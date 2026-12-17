// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import {box, label, group, readonly} from './widgets.js';
import {addField} from './fields.js';
import {ADVANCED_FIELDS} from '../fields.js';

export function createAdvanced(data)
{
    const content = box();
    const fields = {};
    const launch = group('Launch configuration',
        'Editable with confirmation on Apply. These settings can affect startup, menus and window grouping. No command is executed by this editor.');

    for (const [key, title] of ADVANCED_FIELDS)
        fields[key] = addField(launch, key, title, data.values[key], !data.conflict);

    content.append(launch);
    content.append(label('Exec: use a program name or absolute path, quote paths with spaces, and preserve field codes such as %U or %F. TryExec checks availability. Categories: Utility;FileManager;. D-Bus activation requires actual support by the application.', 'dim-label'));

    const identity = group('Launcher identity', 'Read-only: changing the desktop ID or file locations would break launcher identity and rollback.');
    readonly(identity, 'Desktop ID', data.id);
    readonly(identity, 'Effective launcher', data.source);
    readonly(identity, 'Local override target', data.target);
    readonly(identity, 'Local file exists', data.local.text === null ? 'No' : 'Yes');
    content.append(identity);
    content.append(label('A local override shadows the packaged launcher, including future package updates. Restore original removes an override created by this editor or restores the pre-existing local file.', 'dim-label'));
    return {content, fields};
}
