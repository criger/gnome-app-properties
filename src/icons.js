// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

// Adapted from criger/zorinos-fisheye-taskbar, icon-preferences.js.
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';

export function giconFromSerialized(serialized)
{
    if (!serialized)
        return null;

    try
    {
        return Gio.icon_new_for_string(serialized);
    }
    catch (error)
    {
        return null;
    }
}

export function defaultIconPath(row)
{
    const icon = giconFromSerialized(row.icon);

    if (!icon)
        return '';

    const file = icon.get_file?.();

    if (file?.get_path?.())
        return file.get_path();

    try
    {
        const display = Gdk.Display.get_default();
        if (!display)
            return '';

        const theme = Gtk.IconTheme.get_for_display(display);
        const resolved = theme.lookup_by_gicon(icon, row.size, 1,
            Gtk.TextDirection.NONE, Gtk.IconLookupFlags.NONE);

        // Theme and resource icons do not always have a filesystem path.
        return resolved?.get_file?.()?.get_path?.() ?? '';
    }
    catch (error)
    {
        return '';
    }
}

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


export function chooseIcon(window, currentPath, callback) {
    const dialog = new Gtk.FileDialog({title:'Choose application icon', modal:true});
    const filter = new Gtk.FileFilter();
    filter.set_name('Images');
    for (const mime of ['image/png','image/svg+xml','image/webp','image/jpeg','image/x-icon','image/vnd.microsoft.icon'])
        filter.add_mime_type(mime);
    dialog.set_default_filter(filter);
    if (currentPath && GLib.path_is_absolute(currentPath) && GLib.file_test(currentPath, GLib.FileTest.IS_REGULAR))
        dialog.set_initial_file(Gio.File.new_for_path(currentPath));
    dialog.open(window,null,(picker,result)=>{
        let file;
        try {file=picker.open_finish(result);} catch {return;}
        const path=file?.get_path();
        if (path) callback(path);
    });
}
