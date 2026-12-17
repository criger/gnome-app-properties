// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {assertDesktopId, reconcileJournal} from './core.js';
import {checkDir, ensureDir, file, pathFor, read, writeAtomic, encode,
    notFound, MAX_JOURNAL_BYTES} from './file-repository.js';

const STATE = pathFor(GLib.get_user_state_dir(), 'gnome-app-properties');

export function emptyState(id)
{
    return {version: 1, id, steps: [], events: [], pending: null};
}

const textOrNull = value => value === null || typeof value === 'string';
const validEvent = value => value && ['save', 'undo', 'restore'].includes(value.kind) &&
    typeof value.date === 'string';

function validSteps(steps)
{
    return Array.isArray(steps) && steps.length <= 100 &&
        steps.every((step, index) => step && textOrNull(step.before) &&
            typeof step.after === 'string' && typeof step.date === 'string' &&
            (index === 0 || step.before === steps[index - 1].after));
}

function validateState(state, id)
{
    if (!state || state.version !== 1 || state.id !== id || !validSteps(state.steps) ||
        !Array.isArray(state.events) || !state.events.every(validEvent))
        throw new Error('Unrecognized backup journal. No files were changed.');

    const pending = state.pending;
    if (pending !== null &&
        (!pending || !textOrNull(pending.before) || !textOrNull(pending.after) ||
         !validSteps(pending.steps) || !validEvent(pending.event) ||
         (state.steps.length && pending.before !== state.steps.at(-1).after) ||
         (pending.steps.length && pending.after !== pending.steps.at(-1).after)))
        throw new Error('Unrecognized pending change. No files were changed.');
}

export function loadJournal(id, current)
{
    assertDesktopId(id);
    checkDir(STATE);
    const path = pathFor(STATE, id + '.json');
    const revision = read(path, MAX_JOURNAL_BYTES);
    if (revision.text === null)
        return {path, revision, state: emptyState(id)};

    const state = JSON.parse(revision.text);
    validateState(state, id);
    return {path, revision, state: reconcileJournal(state, current)};
}

export function writeJournal(journal, state)
{
    const text = JSON.stringify(state);
    if (encode(text).length > MAX_JOURNAL_BYTES)
        throw new Error('Backup history exceeds safety limit.');

    writeAtomic(journal.path, text, journal.revision, true);
    const revision = read(journal.path, MAX_JOURNAL_BYTES);
    if (revision.text !== text)
        throw new Error('Journal changed unexpectedly. No further writes were attempted.');
    return {...journal, revision, state};
}

export function withLock(id, callback)
{
    assertDesktopId(id);
    ensureDir(STATE);
    const lock = file(pathFor(STATE, id + '.lock'));
    try
    {
        lock.make_directory(null);
    }
    catch (error)
    {
        throw new Error('Another editor may be active, or a stale lock exists. See README. ' + error.message);
    }
    try
    {
        return callback();
    }
    finally
    {
        lock.delete(null);
    }
}

export function listManagedIds()
{
    checkDir(STATE);
    let enumerator;
    try
    {
        enumerator = file(STATE).enumerate_children('standard::name,standard::type',
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    }
    catch (error)
    {
        if (notFound(error))
            return [];
        throw error;
    }

    const ids = [];
    try
    {
        let info;
        while ((info = enumerator.next_file(null)))
        {
            const name = info.get_name();
            if (info.get_file_type() !== Gio.FileType.REGULAR || !name.endsWith('.desktop.json'))
                continue;
            try
            {
                ids.push(assertDesktopId(name.slice(0, -'.json'.length)));
            }
            catch
            {
                // Ignore unrelated files.
            }
        }
    }
    finally
    {
        enumerator.close(null);
    }
    return ids;
}
