// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {inspect,mutate,installationLabel} from './store.js';
import {chooseIcon,giconFromSerialized,defaultIconPath,imageFileError} from './icons.js';
import {assertDesktopId} from './core.js';

const app=new Adw.Application({application_id:'io.github.criger.ApplicationProperties',flags:Gio.ApplicationFlags.NON_UNIQUE});
let window;
const initialId=ARGV[0]??null;

function box(vertical=true,spacing=12) {
    return new Gtk.Box({orientation:vertical?Gtk.Orientation.VERTICAL:Gtk.Orientation.HORIZONTAL,spacing});
}
function label(text,css=null) {
    const l=new Gtk.Label({label:text,xalign:0,wrap:true,selectable:true});
    if(css) l.add_css_class(css);
    return l;
}
function button(text,callback,css=null) {
    const b=new Gtk.Button({label:text,valign:Gtk.Align.CENTER});
    if(css) b.add_css_class(css);
    b.connect('clicked',callback);
    return b;
}
function group(title,description='') {
    return new Adw.PreferencesGroup({title,description});
}
function readonly(group,title,value) {
    const row=new Adw.ActionRow({title});
    const l=label(value||'Not set','dim-label');
    l.set_max_width_chars(44);
    l.set_hexpand(true);
    l.set_halign(Gtk.Align.END);
    row.add_suffix(l);group.add(row);
    return row;
}
function scroll(child) {
    const s=new Gtk.ScrolledWindow({hscrollbar_policy:Gtk.PolicyType.NEVER,vexpand:true});
    const clamp=new Adw.Clamp({maximum_size:760,tightening_threshold:480});
    child.set_margin_top(20);child.set_margin_bottom(20);child.set_margin_start(24);child.set_margin_end(24);
    clamp.set_child(child);s.set_child(clamp);
    return s;
}
function shell(title) {
    const root=box(true,0);
    const header=new Adw.HeaderBar();
    header.set_title_widget(new Adw.WindowTitle({title,subtitle:'Application Properties'}));
    root.append(header);
    window.set_content(root);
    return {root,header};
}
function confirm(title,body,action,callback,destructive=false) {
    const d=new Adw.MessageDialog({transient_for:window,modal:true,heading:title,body});
    d.add_response('cancel','Cancel');
    d.add_response('confirm',action);
    if(destructive) d.set_response_appearance('confirm',Adw.ResponseAppearance.DESTRUCTIVE);
    d.set_default_response('cancel');d.set_close_response('cancel');
    d.connect('response',(_d,response)=>{if(response==='confirm') callback();});
    d.present();
}
function showError(error,id) {
    const {root,header}=shell('Application Properties');
    header.pack_start(button('All applications',showPicker));
    const c=box();c.append(label('Cannot open this application','title-2'));c.append(label(error.message));
    if(id)c.append(button('Retry',()=>showProperties(id)));
    root.append(scroll(c));
}
function showPicker() {
    const {root}=shell('Installed applications');
    const c=box();
    c.append(label('Choose an application to view or edit its launcher.','dim-label'));
    const search=new Gtk.SearchEntry({placeholder_text:'Search applications…'});
    c.append(search);
    const list=new Gtk.ListBox({selection_mode:Gtk.SelectionMode.NONE,activate_on_single_click:true});
    list.add_css_class('boxed-list');
    const rows=[];
    const seen=new Set();
    for(const info of Gio.AppInfo.get_all().sort((a,b)=>a.get_display_name().localeCompare(b.get_display_name()))) {
        try {
            const id=assertDesktopId(info.get_id());
            if(seen.has(id)||!info.get_filename?.()||!info.should_show())continue;
            seen.add(id);
            const row=new Adw.ActionRow({title:info.get_display_name(),subtitle:id,activatable:true});
            const image=new Gtk.Image({pixel_size:32});
            if(info.get_icon())image.set_from_gicon(info.get_icon());
            row.add_prefix(image);
            row.add_suffix(new Gtk.Image({icon_name:'go-next-symbolic'}));
            row.connect('activated',()=>showProperties(id));
            rows.push(row);list.append(row);
        } catch { /* Unsupported desktop IDs are intentionally omitted. */ }
    }
    list.set_filter_func(row=>{
        const q=search.get_text().toLowerCase();
        return (row.title+' '+row.subtitle).toLowerCase().includes(q);
    });
    search.connect('search-changed',()=>list.invalidate_filter());
    if(!rows.length)c.append(label('No supported desktop launchers found.'));
    c.append(list);root.append(scroll(c));
}

function showProperties(id,message='') {
    let data;
    try {data=inspect(id);} catch(e) {showError(e,id);return;}
    const {root,header}=shell(data.displayName);
    const dirty=()=>Object.entries(fields).some(([k,row])=>row.get_text()!==data.values[k]);
    function navigate(callback) {
        if(dirty())confirm('Discard unsaved changes?','Your launcher has not been changed.','Discard',callback);
        else callback();
    }
    header.pack_start(button('All apps',()=>navigate(showPicker)));
    const stack=new Gtk.Stack({vexpand:true,transition_type:Gtk.StackTransitionType.CROSSFADE});
    const switcher=new Gtk.StackSwitcher({stack,halign:Gtk.Align.CENTER,margin_top:8,margin_bottom:8});
    root.append(switcher);root.append(stack);
    const general=box(),advanced=box(),history=box();
    stack.add_titled(scroll(general),'general','General');
    stack.add_titled(scroll(advanced),'advanced','Advanced');
    stack.add_titled(scroll(history),'history','History');

    const hero=box(false,20);
    const iconCol=box(true,8);
    const image=new Gtk.Image({pixel_size:80,icon_name:'application-x-executable'});
    const original=giconFromSerialized(data.serializedIcon);
    if(original)image.set_from_gicon(original);
    iconCol.append(image);
    const iconButton=button('Change icon…',()=>{
        chooseIcon(window,fields.Icon.get_text()||resolvedPath,path=>{
            const error=imageFileError(path);
            if(error){status.set_label(error);return;}
            fields.Icon.set_text(path);
        });
    });
    iconButton.set_sensitive(!data.conflict);
    iconCol.append(iconButton);
    const details=box(true,6);
    details.set_valign(Gtk.Align.CENTER);details.set_hexpand(true);
    details.append(label(data.displayName,'title-1'));
    details.append(label(installationLabel(data),'dim-label'));
    details.append(label(data.state.steps.length?'Managed local customization':'Original launcher not modified by this editor','dim-label'));
    hero.append(iconCol);hero.append(details);general.append(hero);

    const fields={};
    const g=group('Application','Changes are staged until Apply. Localized name/description translations are preserved and may take precedence over the base values.');
    for(const [key,title] of [['Name','Application name'],['Comment','Description'],['Icon','Icon name or absolute path']]) {
        const row=new Adw.EntryRow({title,text:data.values[key],editable:!data.conflict});
        fields[key]=row;g.add(row);
    }
    general.append(g);
    const resolvedPath=defaultIconPath({icon:data.serializedIcon,size:128});
    const info=group('Current icon','Theme names are preserved as names; the resolved path is informational only. SVG or square PNG is recommended.');
    readonly(info,'Resolved icon path',resolvedPath||'Theme/resource icon without local path');
    general.append(info);
    fields.Icon.connect('changed',()=>{
        const v=fields.Icon.get_text();
        try {
            if(!v) image.set_from_icon_name('application-x-executable');
            else if(GLib.path_is_absolute(v)) {
                if(!imageFileError(v))image.set_from_file(v);
            } else image.set_from_icon_name(v);
        } catch {image.set_from_icon_name('application-x-executable');}
    });

    const launch=group('Launch configuration','Read-only in version 0.1 to avoid breaking application startup, desktop actions or D-Bus activation.');
    for(const [key,title] of [['Exec','Command'],['Path','Working directory'],['TryExec','TryExec'],['StartupWMClass','Window class'],['Terminal','Terminal'],['DBusActivatable','D-Bus activation'],['Categories','Categories']])
        readonly(launch,title,data.values[key]);
    advanced.append(launch);
    const identity=group('Launcher identity');
    readonly(identity,'Desktop ID',data.id);
    readonly(identity,'Effective launcher',data.source);
    readonly(identity,'Local override target',data.target);
    readonly(identity,'Local file exists',data.local.text===null?'No':'Yes');
    advanced.append(identity);
    advanced.append(label('A local override shadows the packaged launcher, including future package launcher updates. Restore original removes only an override created by this editor, or restores the pre-existing local file.','dim-label'));

    const h=group('Change history','Backup data is retained per application. Restore never resets other applications.');
    if(!data.state.events.length)readonly(h,'No recorded changes','');
    for(const event of [...data.state.events].reverse().slice(0,30))
        readonly(h,({save:'Saved changes',undo:'Undid last change',restore:'Restored original'})[event.kind]??event.kind,event.date);
    readonly(h,'Reversible changes',String(data.state.steps.length));
    history.append(h);
    const hbuttons=box(false);
    const undo=button('Undo last change',()=>ask('undo'));
    const restore=button('Restore original',()=>ask('restore'),'destructive-action');
    undo.set_sensitive(!data.conflict&&data.state.steps.length>0);
    restore.set_sensitive(!data.conflict&&data.state.steps.length>0);
    hbuttons.append(undo);hbuttons.append(restore);history.append(hbuttons);

    const footer=box(true,8);
    footer.set_margin_top(8);footer.set_margin_bottom(14);footer.set_margin_start(20);footer.set_margin_end(20);
    const status=label(data.conflict||message||'Original system files are never written.','dim-label');
    footer.append(status);
    const actions=box(false,8);
    const reload=button('Reload',()=>navigate(()=>showProperties(id)));
    const cancel=button('Cancel',()=>navigate(()=>window.close()));
    const apply=button('Apply',()=>{
        try {
            const changes=Object.fromEntries(Object.entries(fields).map(([k,row])=>[k,row.get_text()]));
            if(changes.Icon&&GLib.path_is_absolute(changes.Icon)&&changes.Icon!==data.values.Icon) {
                const error=imageFileError(changes.Icon);
                if(error)throw new Error(error);
            }
            mutate(data,'save',changes);
            showProperties(id,'Changes saved. Some running applications may need a restart.');
        } catch(e){status.set_label(e.message);}
    },'suggested-action');
    apply.set_sensitive(false);
    for(const row of Object.values(fields))row.connect('changed',()=>apply.set_sensitive(!data.conflict&&dirty()));
    const spacer=new Gtk.Box({hexpand:true});
    actions.append(reload);actions.append(spacer);actions.append(cancel);actions.append(apply);
    footer.append(actions);root.append(new Gtk.Separator({orientation:Gtk.Orientation.HORIZONTAL}));root.append(footer);

    function ask(kind) {
        const isRestore=kind==='restore';
        confirm(isRestore?'Restore original launcher?':'Undo the last change?',
            (isRestore?'All changes made by this editor for this application will be reverted.':'The previous launcher revision will be restored.')+(dirty()?' Unsaved edits will be discarded.':''),
            isRestore?'Restore':'Undo',()=>{
                try {mutate(data,kind);showProperties(id,isRestore?'Original launcher restored.':'Last change undone.');}
                catch(e){status.set_label(e.message);}
            },isRestore);
    }
}

app.connect('activate',()=>{
    window=new Adw.ApplicationWindow({application:app,default_width:720,default_height:660,title:'Application Properties'});
    if(initialId)showProperties(initialId);else showPicker();
    window.present();
});
app.run([]);
