// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk?version=4.0';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {launchEditor} from './src/launch-editor.js';

export default class ApplicationPropertiesPreferences extends ExtensionPreferences
{
    fillPreferencesWindow(window)
    {
        const page = new Adw.PreferencesPage
        ({
            title: 'Application Properties',
            icon_name: 'preferences-system-symbolic',
        });
        const group = new Adw.PreferencesGroup
        ({
            title: 'Application editor',
            description: 'Open an application from the list, or right-click its icon and choose Properties. App Details remains unchanged.',
        });
        const row = new Adw.ActionRow
        ({
            title: 'Browse installed applications',
            subtitle: 'Also works when a third-party menu is not supported.',
        });
        const button = new Gtk.Button({label: 'Open', valign: Gtk.Align.CENTER});
        button.connect('clicked', () => launchEditor(this.dir));
        row.add_suffix(button);
        group.add(row);
        page.add(group);

        const safety = new Adw.PreferencesGroup
        ({
            title: 'Safety',
            description: 'Changes are saved only to user-local launchers. A write-ahead journal supports per-app undo and restore. Disabling the extension removes the menu integration but keeps explicitly saved launcher edits.',
        });
        page.add(safety);
        window.add(page);
    }
}
