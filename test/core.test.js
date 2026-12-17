// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assertDesktopId, patchDesktop, reconcileJournal, planChange} from '../src/core.js';
import {changedFields, hasAdvancedChanges, validateLaunchCombination} from '../src/fields.js';

const sample = '[Desktop Entry]\nType=Application\n# comment\nName=App\nName[nb]=Appen\nExec=app %U\nIcon=app\nX-Vendor=1\n[Desktop Action Test]\nName=Test\nExec=test\n';
const initial = {steps: [], events: [], pending: null};

test('patch preserves other fields and actions', () =>
{
    assert.equal(patchDesktop(sample, {Icon: '/tmp/new.svg'}), sample.replace('Icon=app', 'Icon=/tmp/new.svg'));
});

test('insertion preserves CRLF', () =>
{
    assert.match(patchDesktop('[Desktop Entry]\r\nName=A\r\n[Other]\r\nX=Y', {Comment: 'hello'}),
        /Comment=hello\r\n\[Other\]/);
});

test('reject unsafe keys, multiline, traversal, duplicates', () =>
{
    assert.throws(() => patchDesktop(sample, {Type: 'Link'}));
    assert.throws(() => patchDesktop(sample, {Name: 'a\nb'}));
    assert.throws(() => assertDesktopId('../bad.desktop'));
    assert.throws(() => patchDesktop('[Desktop Entry]\nName=A\nName=B\n', {Name: 'C'}));
});

test('advanced fields update only the Desktop Entry group', () =>
{
    const result = patchDesktop(sample,
    {
        Exec: '/bin/true %F',
        Path: '/tmp',
        TryExec: '/bin/true',
        StartupWMClass: 'Fixture',
        Terminal: 'false',
        DBusActivatable: 'false',
        Categories: 'Utility;FileManager;',
    });

    assert.match(result, /^Exec=\/bin\/true %F$/m);
    assert.match(result, /^Path=\/tmp$/m);
    assert.match(result, /^TryExec=\/bin\/true$/m);
    assert.match(result, /^StartupWMClass=Fixture$/m);
    assert.match(result, /^Terminal=false$/m);
    assert.match(result, /^DBusActivatable=false$/m);
    assert.match(result, /^Categories=Utility;FileManager;$/m);
    assert.ok(result.endsWith('[Desktop Action Test]\nName=Test\nExec=test\n'));
    assert.match(result, /^Name\[nb\]=Appen$/m);
});

test('unset optional values remove keys rather than writing invalid empty booleans', () =>
{
    const original = '[Desktop Entry]\nName=App\nTerminal=true\nPath=/tmp\n[Desktop Action Test]\nName=Test\n';
    assert.equal(patchDesktop(original, {Terminal: '', Path: ''}),
        '[Desktop Entry]\nName=App\n[Desktop Action Test]\nName=Test\n');
});

test('invalid advanced values are rejected', () =>
{
    assert.throws(() => patchDesktop(sample, {Terminal: 'yes'}));
    assert.throws(() => patchDesktop(sample, {DBusActivatable: '1'}));
    assert.throws(() => patchDesktop(sample, {Path: 'relative'}));
    assert.throws(() => patchDesktop(sample, {TryExec: './app'}));
    assert.throws(() => patchDesktop(sample, {Categories: 'Utility'}));
    assert.throws(() => patchDesktop(sample, {Exec: 'app %z'}));
    assert.throws(() => patchDesktop(sample, {Exec: 'app %f %U'}));
    assert.throws(() => patchDesktop(sample, {Exec: 'app %'}));
    assert.match(patchDesktop(sample, {Exec: 'app %% %U'}), /Exec=app %% %U/);
});

test('missing command is allowed only for D-Bus activation', () =>
{
    assert.throws(() => validateLaunchCombination({Exec: '', DBusActivatable: 'false'}));
    validateLaunchCombination({Exec: '', DBusActivatable: 'true'});
    validateLaunchCombination({Exec: '/bin/true', DBusActivatable: ''});
});

test('unchanged legacy fields are not revalidated on unrelated edits', () =>
{
    assert.deepEqual(changedFields({Exec: 'app %d', Icon: 'old'}, {Exec: 'app %d', Icon: 'new'}), {Icon: 'new'});
    assert.equal(hasAdvancedChanges({Icon: 'new'}), false);
    assert.equal(hasAdvancedChanges({Exec: '/bin/true'}), true);
    assert.throws(() => changedFields({}, {Type: 'Link'}));
});

test('undo new override restores absence', () =>
{
    const pending = planChange(initial, null, sample, 'save', 'now');
    const state = reconcileJournal({...initial, pending}, sample);
    assert.equal(planChange(state, sample, null, 'undo', 'now').after, null);
});

test('restore existing local file byte for byte after advanced change', () =>
{
    const next = patchDesktop(sample, {Exec: '/bin/true', Terminal: 'true'});
    const pending = planChange(initial, sample, next, 'save', 'now');
    const state = reconcileJournal({...initial, pending}, next);
    assert.equal(planChange(state, next, null, 'restore', 'now').after, sample);
});

test('recovery and conflict detection', () =>
{
    const pending = planChange(initial, null, sample, 'save', 'now');
    assert.equal(reconcileJournal({...initial, pending}, null).steps.length, 0);
    assert.throws(() => reconcileJournal({...initial, pending}, 'foreign'));
    const state = reconcileJournal({...initial, pending}, sample);
    assert.throws(() => planChange(state, 'foreign', 'next', 'save', 'now'));
});
