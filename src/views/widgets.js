// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';

export function box(vertical = true, spacing = 12)
{
    return new Gtk.Box
    ({
        orientation: vertical ? Gtk.Orientation.VERTICAL : Gtk.Orientation.HORIZONTAL,
        spacing,
    });
}

export function label(text, css = null)
{
    const widget = new Gtk.Label({label: text, xalign: 0, wrap: true, selectable: true});
    if (css)
        widget.add_css_class(css);
    return widget;
}

export function button(text, callback, css = null)
{
    const widget = new Gtk.Button({label: text, valign: Gtk.Align.CENTER});
    if (css)
        widget.add_css_class(css);
    widget.connect('clicked', callback);
    return widget;
}

export function group(title, description = '')
{
    return new Adw.PreferencesGroup({title, description});
}

export function readonly(container, title, value)
{
    const row = new Adw.ActionRow({title});
    const widget = label(value || 'Not set', 'dim-label');
    widget.set_max_width_chars(44);
    widget.set_hexpand(true);
    widget.set_halign(Gtk.Align.END);
    row.add_suffix(widget);
    container.add(row);
    return row;
}

export function scroll(child)
{
    const widget = new Gtk.ScrolledWindow({hscrollbar_policy: Gtk.PolicyType.NEVER, vexpand: true});
    const clamp = new Adw.Clamp({maximum_size: 760, tightening_threshold: 480});
    child.set_margin_top(20);
    child.set_margin_bottom(20);
    child.set_margin_start(24);
    child.set_margin_end(24);
    clamp.set_child(child);
    widget.set_child(clamp);
    return widget;
}

export function shell(window, title)
{
    const root = box(true, 0);
    const header = new Adw.HeaderBar();
    header.set_title_widget(new Adw.WindowTitle({title, subtitle: 'Application Properties'}));
    root.append(header);
    window.set_content(root);
    return {root, header};
}

export function confirm(window, title, body, action, callback, destructive = false)
{
    const dialog = new Adw.MessageDialog
    ({
        transient_for: window,
        modal: true,
        heading: title,
        body,
    });
    dialog.add_response('cancel', 'Cancel');
    dialog.add_response('confirm', action);
    if (destructive)
        dialog.set_response_appearance('confirm', Adw.ResponseAppearance.DESTRUCTIVE);
    dialog.set_default_response('cancel');
    dialog.set_close_response('cancel');
    dialog.connect('response', (_dialog, response) =>
    {
        if (response === 'confirm')
            callback();
    });
    dialog.present();
}
