// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import {patchDesktop, planChange, reconcileJournal} from './core.js';
import {changedFields} from './fields.js';
import {validateLauncherChanges} from './validation.js';
import {encode, MAX_LAUNCHER_BYTES} from './file-repository.js';
import {loadLauncher, parse, value, saveLauncher} from './launcher-repository.js';
import {emptyState, loadJournal, writeJournal, withLock} from './journal-repository.js';

export {installationLabel} from './launcher-repository.js';
export {listManagedIds} from './journal-repository.js';

function inspectWithJournal(id)
{
    const launcher = loadLauncher(id);
    const journal = loadJournal(id, launcher.local.text);
    const conflict = journal.state.steps.length && launcher.local.text !== journal.state.steps.at(-1).after
        ? 'The launcher was changed by another program. Editing and rollback are disabled.'
        : '';
    return {launcher, journal, conflict};
}

export function inspect(id)
{
    const launcher = loadLauncher(id);
    let state;
    let conflict = '';
    try
    {
        state = loadJournal(id, launcher.local.text).state;
        if (state.steps.length && launcher.local.text !== state.steps.at(-1).after)
            conflict = 'The launcher was changed by another program. Editing and rollback are disabled.';
    }
    catch (error)
    {
        state = emptyState(id);
        conflict = error.message;
    }
    return {...launcher, state, conflict};
}

function ensureFresh(snapshot, fresh)
{
    if (fresh.source !== snapshot.source || fresh.src.text !== snapshot.src.text ||
        fresh.local.text !== snapshot.local.text || fresh.local.etag !== snapshot.local.etag)
        throw new Error('Launcher changed while this dialog was open. Reload and review before retrying.');
}

function prepareSave(fresh, changes)
{
    const delta = changedFields(fresh.values, changes);
    if (!Object.keys(delta).length)
        return null;

    validateLauncherChanges(fresh.id, fresh.values, delta);
    const next = patchDesktop(fresh.src.text, delta);
    if (encode(next).length > MAX_LAUNCHER_BYTES)
        throw new Error('Launcher exceeds safety limit.');

    const parsed = parse(next);
    for (const [key, expected] of Object.entries(delta))
    {
        if (value(parsed, key) !== expected)
            throw new Error('Desktop entry validation failed for ' + key);
    }
    return next;
}

function commitChange(fresh, journal, pending)
{
    if (pending.after !== null)
        parse(pending.after);

    // The pending revision is persisted before touching the launcher.
    const pendingState = {...journal.state, pending};
    const prepared = writeJournal(journal, pendingState);
    saveLauncher(fresh, pending.after);
    const committed = reconcileJournal(pendingState, pending.after);
    writeJournal(prepared, committed);
}

export function mutate(snapshot, kind, changes = {})
{
    const id = snapshot.id;
    return withLock(id, () =>
    {
        const {launcher: fresh, journal, conflict} = inspectWithJournal(id);
        if (conflict)
            throw new Error(conflict);
        ensureFresh(snapshot, fresh);

        const next = kind === 'save' ? prepareSave(fresh, changes) : null;
        if (kind === 'save' && next === null)
            return inspect(id);

        const pending = planChange(journal.state, fresh.local.text, next, kind, new Date().toISOString());
        if (pending)
            commitChange(fresh, journal, pending);

        return inspect(id);
    });
}
