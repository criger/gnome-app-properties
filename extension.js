// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as AppMenu from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {assertDesktopId} from './src/core.js';

export default class ApplicationPropertiesExtension extends Extension {
    enable() {
        this._menus=new Map();
        this._injections=new InjectionManager();
        const extension=this;
        // Hook at open time: also handles menus created before this extension was enabled.
        this._injections.overrideMethod(AppMenu.AppMenu.prototype,'open',original=>function(...args) {
            try {extension._attach(this);} catch(e) {console.warn('[Application Properties] '+e.message);}
            return original.apply(this,args);
        });
    }

    _attach(menu) {
        const app=menu._app;
        let id;
        try {
            id=assertDesktopId(app?.get_id());
            const info=app?.app_info??app?.get_app_info?.();
            if(!info?.get_filename?.()) id=null;
        } catch {id=null;}
        let entry=this._menus.get(menu);
        if(!id) {
            if(entry) entry.item.hide();
            return;
        }
        if(entry) {entry.id=id;entry.item.show();return;}
        const item=new PopupMenu.PopupMenuItem('Properties');
        entry={id,item,destroyId:0};
        item.connect('activate',()=>{
            try {
                Gio.Subprocess.new(['gjs','-m',this.dir.get_child('src').get_child('editor.js').get_path(),entry.id],Gio.SubprocessFlags.NONE);
                Main.overview.hide();
            } catch(e) {Main.notifyError('Application Properties',e.message);}
        });
        // Never rename, hide or remove the stock App Details item.
        const items=menu._getMenuItems?.()??[];
        const index=items.indexOf(menu._detailsItem);
        if(index>=0) menu.addMenuItem(item,index+1);
        else menu.addMenuItem(item);
        entry.destroyId=menu.actor.connect('destroy',()=>this._menus?.delete(menu));
        this._menus.set(menu,entry);
    }

    disable() {
        this._injections?.clear();
        this._injections=null;
        for(const [menu,entry] of this._menus??[]) {
            try {menu.actor.disconnect(entry.destroyId);entry.item.destroy();}
            catch(e) {console.warn('[Application Properties] cleanup: '+e.message);}
        }
        this._menus?.clear();
        this._menus=null;
    }
}
