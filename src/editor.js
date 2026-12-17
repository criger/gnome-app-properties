// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';
import Gio from 'gi://Gio';
import {inspect, mutate, installationLabel, listManagedIds} from './store.js';
import {PropertiesController} from './properties-controller.js';
import {box, label, button, scroll, shell, confirm} from './views/widgets.js';
import {showPicker} from './views/picker.js';
import {createGeneral} from './views/general.js';
import {createAdvanced} from './views/advanced.js';
import {createHistory} from './views/history.js';

const app = new Adw.Application
({
    application_id: 'io.github.criger.ApplicationProperties',
    flags: Gio.ApplicationFlags.NON_UNIQUE,
});
let window;
const initialId = ARGV[0] ?? null;

function browse()
{
    let ids = [];
    try
    {
        ids = listManagedIds();
    }
    catch (error)
    {
        console.warn('[Application Properties] ' + error.message);
    }
    showPicker(window, showProperties, ids);
}

function showError(error, id)
{
    const {root, header} = shell(window, 'Application Properties');
    header.pack_start(button('All applications', browse));
    const content = box();
    content.append(label('Cannot open this application', 'title-2'));
    content.append(label(error.message));
    if (id)
        content.append(button('Retry', () => showProperties(id)));
    root.append(scroll(content));
}

function createFooter(root, controller, status)
{
    const footer = box(true, 8);
    footer.set_margin_top(8);
    footer.set_margin_bottom(14);
    footer.set_margin_start(20);
    footer.set_margin_end(20);
    footer.append(status);

    const actions = box(false, 8);
    const reload = button('Reload', () => controller.navigate(() => showProperties(controller.data.id)));
    const cancel = button('Cancel', () => controller.navigate(() => window.close()));
    const apply = button('Apply', () => controller.apply(), 'suggested-action');
    apply.set_sensitive(false);
    for (const field of Object.values(controller.fields))
        field.onChange(() => apply.set_sensitive(!controller.data.conflict && controller.isDirty()));

    actions.append(reload);
    actions.append(new Gtk.Box({hexpand: true}));
    actions.append(cancel);
    actions.append(apply);
    footer.append(actions);
    root.append(new Gtk.Separator({orientation: Gtk.Orientation.HORIZONTAL}));
    root.append(footer);
}

function showProperties(id, message = '')
{
    let data;
    try
    {
        data = inspect(id);
    }
    catch (error)
    {
        showError(error, id);
        return;
    }

    const {root, header} = shell(window, data.displayName);
    const status = label(data.conflict || message || 'Original system files are never written.', 'dim-label');
    const controller = new PropertiesController(data, mutate, showProperties,
        (...args) => confirm(window, ...args), error => status.set_label(error));

    header.pack_start(button('All apps', () => controller.navigate(browse)));
    const stack = new Gtk.Stack({vexpand: true, transition_type: Gtk.StackTransitionType.CROSSFADE});
    const switcher = new Gtk.StackSwitcher({stack, halign: Gtk.Align.CENTER, margin_top: 8, margin_bottom: 8});
    root.append(switcher);
    root.append(stack);

    const general = createGeneral(window, data, installationLabel(data), error => status.set_label(error));
    const advanced = createAdvanced(data);
    const history = createHistory(data, kind => controller.revert(kind));
    controller.fields = {...general.fields, ...advanced.fields};
    stack.add_titled(scroll(general.content), 'general', 'General');
    stack.add_titled(scroll(advanced.content), 'advanced', 'Advanced');
    stack.add_titled(scroll(history), 'history', 'History');
    createFooter(root, controller, status);
}

app.connect('activate', () =>
{
    window = new Adw.ApplicationWindow
    ({
        application: app,
        default_width: 720,
        default_height: 660,
        title: 'Application Properties',
    });
    if (initialId)
        showProperties(initialId);
    else
        browse();
    window.present();
});
app.run([]);
