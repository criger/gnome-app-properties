// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';
import Gio from 'gi://Gio';
import {box, label, scroll, shell} from './widgets.js';
import {assertDesktopId} from '../core.js';

function addRow(list, id, name, icon, onSelect, suffix = '')
{
    const row = new Adw.ActionRow({title: name, subtitle: id + suffix, activatable: true});
    const image = new Gtk.Image({pixel_size: 32, icon_name: 'application-x-executable'});
    if (icon)
        image.set_from_gicon(icon);
    row.add_prefix(image);
    row.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
    row.connect('activated', () => onSelect(id));
    list.append(row);
}

export function showPicker(window, onSelect, managedIds)
{
    const {root} = shell(window, 'Installed applications');
    const content = box();
    content.append(label('Choose an application to view or edit its launcher.', 'dim-label'));
    const search = new Gtk.SearchEntry({placeholder_text: 'Search applications…'});
    content.append(search);

    const list = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.NONE, activate_on_single_click: true});
    list.add_css_class('boxed-list');
    const seen = new Set();
    const apps = Gio.AppInfo.get_all().sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()));
    for (const info of apps)
    {
        try
        {
            const id = assertDesktopId(info.get_id());
            if (seen.has(id) || !info.get_filename?.() || !info.should_show())
                continue;
            seen.add(id);
            addRow(list, id, info.get_display_name(), info.get_icon(), onSelect);
        }
        catch
        {
            // Unsupported desktop IDs are intentionally omitted.
        }
    }

    // Managed launchers remain accessible for recovery even when hidden by Gio.
    for (const id of managedIds)
    {
        if (!seen.has(id))
        {
            seen.add(id);
            addRow(list, id, id, null, onSelect, ' · managed history');
        }
    }
    list.set_filter_func(row =>
    {
        const query = search.get_text().toLowerCase();
        return (row.title + ' ' + row.subtitle).toLowerCase().includes(query);
    });
    search.connect('search-changed', () => list.invalidate_filter());

    if (!seen.size)
        content.append(label('No supported desktop launchers found.'));
    content.append(list);
    root.append(scroll(content));
}
