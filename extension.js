// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as AppMenu from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {assertDesktopId} from './src/core.js';
import {launchEditor} from './src/launch-editor.js';

export default class ApplicationPropertiesExtension extends Extension
{
    enable()
    {
        this._menus = new Map();
        this._injections = new InjectionManager();
        const extension = this;

        // Hook at open time: also handles menus created before enable.
        this._injections.overrideMethod(AppMenu.AppMenu.prototype, 'open', original => function(...args)
        {
            try
            {
                extension._attach(this);
            }
            catch (error)
            {
                console.warn('[Application Properties] ' + error.message);
            }
            return original.apply(this, args);
        });
    }

    _attach(menu)
    {
        const app = menu._app;
        let id;
        try
        {
            id = assertDesktopId(app?.get_id());
            const info = app?.app_info ?? app?.get_app_info?.();
            if (!info?.get_filename?.())
                id = null;
        }
        catch
        {
            id = null;
        }

        let entry = this._menus.get(menu);
        if (!id)
        {
            entry?.item.hide();
            return;
        }
        if (entry)
        {
            entry.id = id;
            entry.item.show();
            return;
        }

        const item = new PopupMenu.PopupMenuItem('Properties');
        entry = {id, item, destroyId: 0};
        item.connect('activate', () =>
        {
            try
            {
                launchEditor(this.dir, entry.id);
                Main.overview.hide();
            }
            catch (error)
            {
                Main.notifyError('Application Properties', error.message);
            }
        });

        // Never rename, hide or remove App Details.
        const items = menu._getMenuItems?.() ?? [];
        const index = items.indexOf(menu._detailsItem);
        if (index >= 0)
            menu.addMenuItem(item, index + 1);
        else
            menu.addMenuItem(item);

        entry.destroyId = menu.actor.connect('destroy', () => this._menus?.delete(menu));
        this._menus.set(menu, entry);
    }

    disable()
    {
        this._injections?.clear();
        this._injections = null;
        for (const [menu, entry] of this._menus ?? [])
        {
            try
            {
                menu.actor.disconnect(entry.destroyId);
                entry.item.destroy();
            }
            catch (error)
            {
                console.warn('[Application Properties] cleanup: ' + error.message);
            }
        }
        this._menus?.clear();
        this._menus = null;
    }
}
