// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';
import {BOOLEAN_KEYS} from '../fields.js';

// An editor field exposes a string value, regardless of its widget type.
export function addField(group, key, title, value, editable)
{
    if (BOOLEAN_KEYS.includes(key) && ['', 'false', 'true'].includes(value))
    {
        const values = ['', 'false', 'true'];
        const row = new Adw.ComboRow
        ({
            title,
            model: Gtk.StringList.new(['Not set (default)', 'False', 'True']),
            selected: values.indexOf(value),
            sensitive: editable,
        });
        group.add(row);
        return {
            getValue: () => values[row.get_selected()],
            onChange: callback => row.connect('notify::selected', callback),
        };
    }

    const row = new Adw.EntryRow({title, text: value, editable});
    group.add(row);
    return {
        getValue: () => row.get_text(),
        setValue: value => row.set_text(value),
        onChange: callback => row.connect('changed', callback),
    };
}
