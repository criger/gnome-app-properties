// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gtk from 'gi://Gtk?version=4.0';
import GLib from 'gi://GLib';
import {box, label, button, group, readonly} from './widgets.js';
import {addField} from './fields.js';
import {GENERAL_FIELDS} from '../fields.js';
import {chooseIcon, giconFromSerialized, defaultIconPath} from '../icons.js';
import {imageFileError} from '../validation.js';

export function createGeneral(window, data, sourceLabel, reportError)
{
    const content = box();
    const fields = {};
    const settings = group('Application',
        'Changes are staged until Apply. Localized name/description translations are preserved and may take precedence over the base values.');

    for (const [key, title] of GENERAL_FIELDS)
        fields[key] = addField(settings, key, title, data.values[key], !data.conflict);

    const image = new Gtk.Image({pixel_size: 80, icon_name: 'application-x-executable'});
    const original = giconFromSerialized(data.serializedIcon);
    if (original)
        image.set_from_gicon(original);

    const resolvedPath = defaultIconPath({icon: data.serializedIcon, size: 128});
    const iconButton = button('Change icon…', () =>
    {
        chooseIcon(window, fields.Icon.getValue() || resolvedPath, path =>
        {
            const error = imageFileError(path);
            if (error)
                reportError(error);
            else
                fields.Icon.setValue(path);
        });
    });
    iconButton.set_sensitive(!data.conflict);

    const iconCol = box(true, 8);
    iconCol.append(image);
    iconCol.append(iconButton);
    const details = box(true, 6);
    details.set_valign(Gtk.Align.CENTER);
    details.set_hexpand(true);
    details.append(label(data.displayName, 'title-1'));
    details.append(label(sourceLabel, 'dim-label'));
    details.append(label(data.state.steps.length ? 'Managed local customization' :
        'Original launcher not modified by this editor', 'dim-label'));

    const hero = box(false, 20);
    hero.append(iconCol);
    hero.append(details);
    content.append(hero);
    content.append(settings);

    const info = group('Current icon',
        'Theme names are preserved as names; the resolved path is informational only. SVG or square PNG is recommended.');
    readonly(info, 'Resolved icon path', resolvedPath || 'Theme/resource icon without local path');
    content.append(info);

    fields.Icon.onChange(() =>
    {
        const value = fields.Icon.getValue();
        try
        {
            if (!value)
                image.set_from_icon_name('application-x-executable');
            else if (GLib.path_is_absolute(value))
            {
                if (!imageFileError(value))
                    image.set_from_file(value);
            }
            else
                image.set_from_icon_name(value);
        }
        catch
        {
            image.set_from_icon_name('application-x-executable');
        }
    });
    return {content, fields};
}
