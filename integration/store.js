// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {inspect, mutate, listManagedIds} from '../src/store.js';

const local = GLib.get_user_data_dir() + '/applications/';
const system = GLib.get_system_data_dirs()[0] + '/applications/';
const fixture = '[Desktop Entry]\nType=Application\nName=Fixture\nName[nb]=Test\nExec=/bin/true\nIcon=application-x-executable\nX-Test=untouched\n';
const path = GLib.get_user_state_dir();
if (!path.includes('/tmp/') && !path.includes('/var/tmp/'))
    throw new Error('Run via scripts/test-integration.sh only.');

const write = (path, text) => Gio.File.new_for_path(path).replace_contents(new TextEncoder().encode(text),
    null, false, Gio.FileCreateFlags.NONE, null);
const read = path => new TextDecoder().decode(Gio.File.new_for_path(path).load_contents(null)[1]);
const exists = path => Gio.File.new_for_path(path).query_exists(null);

function equal(actual, expected, why)
{
    if (actual !== expected)
        throw new Error(why + ': ' + actual + ' != ' + expected);
}

function reject(action)
{
    let rejected = false;
    try
    {
        action();
    }
    catch
    {
        rejected = true;
    }
    if (!rejected)
        throw new Error('Expected refusal');
}

const sysId = 'properties-test-system.desktop';
const localId = 'properties-test-local.desktop';
write(system + sysId, fixture);
write(local + localId, fixture);

let snapshot = inspect(sysId);
equal(snapshot.local.text, null, 'No initial local override');
equal(snapshot.values.Name, 'Fixture', 'Existing key read via GJS');
equal(snapshot.values.Icon, 'application-x-executable', 'Existing icon read via GJS');
for (const key of ['Comment', 'Path', 'DBusActivatable', 'StartupWMClass'])
    equal(snapshot.values[key], '', 'Missing optional ' + key);

mutate(snapshot, 'save', {Icon: 'folder'});
equal(read(system + sysId), fixture, 'System original untouched');
equal(read(local + sysId), fixture.replace('Icon=application-x-executable', 'Icon=folder'), 'Local override only');
mutate(inspect(sysId), 'restore');
equal(exists(local + sysId), false, 'Created override removed');

snapshot = inspect(localId);
const changes =
{
    Exec: '/bin/true %U',
    Path: '/tmp',
    TryExec: '/bin/true',
    StartupWMClass: 'Fixture',
    Terminal: 'true',
    DBusActivatable: 'false',
    Categories: 'Utility;',
};
mutate(snapshot, 'save', changes);
snapshot = inspect(localId);
for (const [key, expected] of Object.entries(changes))
    equal(snapshot.values[key], expected, 'Advanced round trip: ' + key);
equal(listManagedIds().includes(localId), true, 'Managed ID remains discoverable');

const beforeInvalid = read(local + localId);
reject(() => mutate(snapshot, 'save', {Exec: '/definitely-not-installed/fixture'}));
reject(() => mutate(snapshot, 'save', {TryExec: '/definitely-not-installed/fixture'}));
reject(() => mutate(snapshot, 'save', {Path: '/definitely-not-installed/fixture'}));
reject(() => mutate(snapshot, 'save', {Terminal: 'yes'}));
equal(read(local + localId), beforeInvalid, 'Invalid changes must not write the launcher');

mutate(snapshot, 'save', {Terminal: '', Name: 'Changed'});
snapshot = inspect(localId);
equal(snapshot.values.Terminal, '', 'Unset boolean');
mutate(snapshot, 'undo');
equal(read(local + localId), beforeInvalid, 'Undo restores previous advanced revision');
mutate(inspect(localId), 'restore');
equal(read(local + localId), fixture, 'Local original restored byte for byte');

mutate(inspect(localId), 'save', {Icon: 'folder'});
const stale = inspect(localId);
write(local + localId, read(local + localId) + '# external edit\n');
reject(() => mutate(stale, 'restore'));
equal(inspect(localId).conflict.length > 0, true, 'Conflict detected');
print('PASS: Gio persistence, advanced validation, isolation, rollback, undo and conflict detection');
