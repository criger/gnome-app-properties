// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {assertDesktopId, patchDesktop, reconcileJournal, planChange} from './core.js';
import {imageFileError} from './icons.js';

const GROUP = 'Desktop Entry';
const DATA = GLib.build_filenamev([GLib.get_user_data_dir(),'applications']);
const STATE = GLib.build_filenamev([GLib.get_user_state_dir(),'gnome-app-properties']);
const file = path => Gio.File.new_for_path(path);
const encode = text => new TextEncoder().encode(text);
const notFound = e => e.matches?.(Gio.io_error_quark(),Gio.IOErrorEnum.NOT_FOUND);
const pathFor = (dir,name) => GLib.build_filenamev([dir,name]);

function read(path, limit=131072, follow=false) {
    const f=file(path);
    let info;
    try {
        info=f.query_info('standard::type,standard::size',follow ? Gio.FileQueryInfoFlags.NONE : Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,null);
    } catch(e) {if(notFound(e)) return {text:null,etag:null}; throw e;}
    if(info.get_file_type()!==Gio.FileType.REGULAR) throw new Error('Not a regular file: '+path);
    if(info.get_size()>limit) throw new Error('File exceeds safety limit: '+path);
    const [ok,bytes,etag]=f.load_contents(null);
    if(!ok || bytes.length>limit) throw new Error('Cannot safely read: '+path);
    const text=new TextDecoder().decode(bytes);
    const roundtrip=encode(text);
    if(roundtrip.length!==bytes.length || !roundtrip.every((b,i)=>b===bytes[i]) || text.includes('\0'))
        throw new Error('Unsupported text encoding: '+path);
    return {text,etag};
}

function ensureDir(path) {
    if(GLib.mkdir_with_parents(path,0o700)!==0) throw new Error('Cannot create '+path);
    const info=file(path).query_info('standard::type',Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,null);
    if(info.get_file_type()!==Gio.FileType.DIRECTORY) throw new Error('Refusing non-directory or symlink: '+path);
}
function checkDir(path) {
    try {
        const info=file(path).query_info('standard::type',Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,null);
        if(info.get_file_type()!==Gio.FileType.DIRECTORY) throw new Error('Refusing non-directory or symlink: '+path);
    } catch(e) {if(!notFound(e)) throw e;}
}

function parse(text) {
    const key=new GLib.KeyFile();
    key.load_from_bytes(new GLib.Bytes(encode(text)),GLib.KeyFileFlags.KEEP_COMMENTS|GLib.KeyFileFlags.KEEP_TRANSLATIONS);
    if(key.get_string(GROUP,'Type')!=='Application') throw new Error('Only application launchers are supported.');
    return key;
}
// g_key_file_has_key() is skipped by GObject Introspection. GJS exposes
// get_string(), which throws a typed GError for a missing key.
function value(key,name) {
    try {
        return key.get_string(GROUP,name);
    } catch (error) {
        if (error.matches?.(GLib.KeyFileError, GLib.KeyFileError.KEY_NOT_FOUND))
            return '';
        // Missing optional keys are normal; malformed data and other errors are not.
        throw error;
    }
}
function emptyState(id) {return {version:1,id,steps:[],events:[],pending:null};}
function loadJournal(id,current) {
    checkDir(STATE);
    const j=read(pathFor(STATE,id+'.json'),64*1024*1024);
    if(j.text===null) return emptyState(id);
    const state=JSON.parse(j.text);
    if(state.version!==1 || state.id!==id || !Array.isArray(state.steps) || !Array.isArray(state.events))
        throw new Error('Unrecognized backup journal. No files were changed.');
    return reconcileJournal(state,current);
}

function writeAtomic(path,text,expected,privateFile=false) {
    const f=file(path);
    const current=read(path,privateFile?64*1024*1024:131072);
    if(current.text!==expected.text || current.etag!==expected.etag)
        throw new Error('File changed since it was read: '+path);
    if(text===null) {
        if(current.text!==null) f.delete(null);
        return;
    }
    if(current.text!==null) {
        if(!current.etag) throw new Error('Cannot obtain file revision: '+path);
        f.replace_contents(encode(text),current.etag,false,privateFile?Gio.FileCreateFlags.PRIVATE:Gio.FileCreateFlags.NONE,null);
        return;
    }
    // Create in the same directory and publish without replacing an existing file.
    const tmp=f.get_parent().get_child('.app-properties-'+GLib.uuid_string_random()+'.tmp');
    try {
        tmp.replace_contents(encode(text),null,false,Gio.FileCreateFlags.PRIVATE,null);
        tmp.move(f,Gio.FileCopyFlags.NONE,null,null);
    } finally {
        if(tmp.query_exists(null)) tmp.delete(null);
    }
}

export function inspect(id) {
    assertDesktopId(id);
    checkDir(DATA);
    const target=pathFor(DATA,id);
    const local=read(target);
    let app=Gio.DesktopAppInfo.new(id);
    let source=app?.get_filename();
    // Existing local launchers must be edited in place, never shadowed with a second entry.
    if(source?.startsWith(DATA+'/') && source!==target)
        throw new Error('Nested local launcher paths are read-only in this version.');
    if(local.text!==null && source!==target) {
        // DesktopAppInfo's directory cache may lag an atomic creation.
        app=Gio.DesktopAppInfo.new_from_filename(target);
        source=app?.get_filename();
        if(source!==target) throw new Error('Local launcher could not be resolved safely.');
    }
    if(!source) throw new Error('No desktop launcher was found for '+id);
    const src=source===target?local:read(source,131072,true);
    if(src.text===null) throw new Error('Launcher no longer exists.');
    const key=parse(src.text);
    const values={};
    for(const name of ['Name','Comment','Icon','Exec','Path','StartupWMClass','TryExec','Terminal','DBusActivatable','Categories'])
        values[name]=value(key,name);
    const serializedIcon=app.get_icon()?.to_string()??'';
    let state, conflict='';
    try {
        state=loadJournal(id,local.text);
        if(state.steps.length && local.text!==state.steps.at(-1).after)
            conflict='The launcher was changed by another program. Editing and rollback are disabled.';
    } catch(e) {state=emptyState(id);conflict=e.message;}
    return {id,target,source,src,local,values,serializedIcon,state,conflict,displayName:app.get_display_name()};
}

export function mutate(snapshot,kind,changes={}) {
    const {id}=snapshot;
    assertDesktopId(id);
    // A directory lock prevents two instances of this editor from writing concurrently.
    ensureDir(STATE);
    const lock=file(pathFor(STATE,id+'.lock'));
    try {lock.make_directory(null);} catch(e) {throw new Error('Another editor may be active, or a stale lock exists. See README. '+e.message);}
    try {
        const fresh=inspect(id);
        if(fresh.conflict) throw new Error(fresh.conflict);
        if(fresh.source!==snapshot.source || fresh.src.text!==snapshot.src.text ||
           fresh.local.text!==snapshot.local.text || fresh.local.etag!==snapshot.local.etag)
            throw new Error('Launcher changed while this dialog was open. Reload and review before retrying.');
        let next=null;
        if(kind==='save') {
            const delta=Object.fromEntries(Object.entries(changes).filter(([k,v])=>v!==fresh.values[k]));
            if(!Object.keys(delta).length) return fresh;
            if('Icon' in delta && delta.Icon) {
                const path=delta.Icon;
                if(GLib.path_is_absolute(path)) {
                    const error=imageFileError(path);
                    if(error) throw new Error(error);
                } else if(!/^[A-Za-z0-9_.@+-]+$/.test(path)) throw new Error('Use a theme icon name or an absolute image path.');
            }
            next=patchDesktop(fresh.src.text,delta);
            const parsed=parse(next);
            for(const [k,v] of Object.entries(delta))
                if(value(parsed,k)!==v) throw new Error('Desktop entry validation failed for '+k);
            if(encode(next).length>131072) throw new Error('Launcher exceeds safety limit.');
        }
        const pending=planChange(fresh.state,fresh.local.text,next,kind,new Date().toISOString());
        if(!pending) return fresh;
        if(pending.after!==null) parse(pending.after);
        const journal=pathFor(STATE,id+'.json');
        const oldJournal=read(journal,64*1024*1024);
        const pendingState={...fresh.state,pending};
        const journalText=JSON.stringify(pendingState);
        if(encode(journalText).length>64*1024*1024) throw new Error('Backup history exceeds safety limit.');
        // Write-ahead journal: no launcher mutation until the backup is persisted.
        writeAtomic(journal,journalText,oldJournal,true);
        ensureDir(DATA);
        writeAtomic(fresh.target,pending.after,fresh.local);
        const committed=reconcileJournal(pendingState,pending.after);
        writeAtomic(journal,JSON.stringify(committed),read(journal,64*1024*1024),true);
        return inspect(id);
    } finally {lock.delete(null);}
}

export function installationLabel(snapshot) {
    const path=snapshot.source;
    if(path.includes('/flatpak/')) return 'Flatpak export';
    if(path.includes('/snapd/') || path.includes('/snap/')) return 'Snap export';
    if(snapshot.values.Exec.includes('.AppImage')) return 'AppImage (inferred)';
    if(path.startsWith(DATA+'/')) return 'User-local launcher';
    if(path.startsWith('/usr/share/')) return 'System launcher (package type unverified)';
    return 'Other launcher';
}
