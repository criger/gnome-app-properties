// SPDX-License-Identifier: GPL-3.0-or-later
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {inspect,mutate} from '../src/store.js';

const local=GLib.get_user_data_dir()+'/applications/';
const system=GLib.get_system_data_dirs()[0]+'/applications/';
const fixture='[Desktop Entry]\nType=Application\nName=Fixture\nName[nb]=Test\nExec=/bin/true\nIcon=application-x-executable\nX-Test=untouched\n';
const path=GLib.get_user_state_dir();
if(!path.includes('/tmp/') && !path.includes('/var/tmp/')) throw new Error('Run via scripts/test-integration.sh only.');
const write=(p,t)=>Gio.File.new_for_path(p).replace_contents(new TextEncoder().encode(t),null,false,Gio.FileCreateFlags.NONE,null);
const read=p=>new TextDecoder().decode(Gio.File.new_for_path(p).load_contents(null)[1]);
const exists=p=>Gio.File.new_for_path(p).query_exists(null);
function equal(a,b,why){if(a!==b)throw new Error(why+': '+a+' != '+b);}
function reject(fn){let rejected=false;try{fn();}catch{rejected=true;}if(!rejected)throw new Error('Expected refusal');}
const sysId='properties-test-system.desktop', localId='properties-test-local.desktop';
write(system+sysId,fixture);
write(local+localId,fixture);
let s=inspect(sysId);
equal(s.local.text,null,'No initial local override');
equal(s.values.Name,'Fixture','Existing key read via GJS');
equal(s.values.Icon,'application-x-executable','Existing icon read via GJS');
equal(s.values.Comment,'','Missing optional Comment');
equal(s.values.Path,'','Missing optional Path');
equal(s.values.DBusActivatable,'','Missing optional DBusActivatable');
equal(s.values.StartupWMClass,'','Missing optional StartupWMClass');
mutate(s,'save',{Icon:'folder'});
equal(read(system+sysId),fixture,'System original untouched');
equal(read(local+sysId),fixture.replace('Icon=application-x-executable','Icon=folder'),'Local override only');
s=inspect(sysId);
mutate(s,'restore');
equal(exists(local+sysId),false,'Created override removed');
s=inspect(localId);
mutate(s,'save',{Name:'Changed'});
s=inspect(localId);
mutate(s,'save',{Comment:'Second'});
s=inspect(localId);
mutate(s,'undo');
equal(read(local+localId),fixture.replace('Name=Fixture','Name=Changed'),'Undo last change');
s=inspect(localId);
mutate(s,'restore');
equal(read(local+localId),fixture,'Local original restored byte for byte');
s=inspect(localId);
mutate(s,'save',{Icon:'folder'});
const stale=inspect(localId);
write(local+localId,read(local+localId)+'# external edit\n');
reject(()=>mutate(stale,'restore'));
equal(inspect(localId).conflict.length>0,true,'Conflict detected');
print('PASS: Gio persistence, system isolation, local rollback, undo and conflict detection');
