// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import {validateField} from './fields.js';

export function assertDesktopId(id)
{
    if (typeof id !== 'string' || !/^[A-Za-z0-9_][A-Za-z0-9_.@+-]*\.desktop$/.test(id) || id.length > 240)
        throw new Error('Unsupported desktop ID.');
    return id;
}

function desktopGroup(lines)
{
    let start = -1;
    let end = lines.length;
    for (let i = 0; i < lines.length; i++)
    {
        const line = lines[i].replace(/\r?\n$/, '');
        if (line === '[Desktop Entry]')
        {
            if (start !== -1)
                throw new Error('Duplicate Desktop Entry group.');
            start = i;
        }
        else if (start !== -1 && end === lines.length && /^\[.*\]$/.test(line))
            end = i;
    }
    if (start < 0)
        throw new Error('Missing Desktop Entry group.');
    return {start, end};
}

function matchingKeys(lines, start, end, key)
{
    const indexes = [];
    for (let i = start + 1; i < end; i++)
    {
        if (lines[i].match(/^\s*([^=]+?)\s*=/)?.[1] === key)
            indexes.push(i);
    }
    if (indexes.length > 1)
        throw new Error('Duplicate ' + key + ' key.');
    return indexes;
}

export function patchDesktop(text, changes)
{
    const lines = text.split(/(?<=\n)/);
    const ending = text.includes('\r\n') ? '\r\n' : '\n';

    for (const [key, value] of Object.entries(changes))
    {
        validateField(key, value);
        const {start, end} = desktopGroup(lines);
        const indexes = matchingKeys(lines, start, end, key);

        // Empty optional values mean unset, not an invalid empty boolean.
        if (value === '')
        {
            if (indexes.length)
                lines.splice(indexes[0], 1);
            continue;
        }

        const escaped = value.replace(/\\/g, '\\\\')
            .replace(/^ +| +$/g, spaces => '\\s'.repeat(spaces.length));

        if (indexes.length)
        {
            const index = indexes[0];
            const eol = lines[index].match(/\r?\n$/)?.[0] ?? '';
            lines[index] = key + '=' + escaped + eol;
        }
        else
        {
            if (!lines[end - 1].endsWith('\n'))
                lines[end - 1] += ending;
            lines.splice(end, 0, key + '=' + escaped + ending);
        }
    }
    return lines.join('');
}

/** @typedef {{before: string|null, after: string, date: string}} Revision */
/** @typedef {{kind: string, date: string}} HistoryEvent */
/** @typedef {{before: string|null, after: string|null, steps: Revision[], event: HistoryEvent}} PendingChange */
/** @typedef {{version: number, id: string, steps: Revision[], events: HistoryEvent[], pending: PendingChange|null}} Journal */

export function reconcileJournal(state, current)
{
    if (!state.pending)
        return state;
    const pending = state.pending;
    if (current === pending.after)
    {
        return {
            ...state,
            steps: pending.steps,
            events: [...state.events, pending.event].slice(-100),
            pending: null,
        };
    }
    if (current === pending.before)
        return {...state, pending: null};
    throw new Error('An interrupted change conflicts with the current launcher. No files were changed.');
}

export function planChange(state, current, next, kind, date)
{
    if (state.steps.length && current !== state.steps.at(-1).after)
        throw new Error('Launcher changed outside Application Properties. Refusing to overwrite it.');

    let steps;
    let after;
    if (kind === 'save')
    {
        if (current === next)
            return null;
        if (typeof next !== 'string')
            throw new Error('A save requires launcher text.');
        if (state.steps.length >= 100)
            throw new Error('History limit reached. Restore original before editing again.');
        after = next;
        steps = [...state.steps, {before: current, after, date}];
    }
    else if (kind === 'undo' || kind === 'restore')
    {
        if (!state.steps.length)
            return null;
        after = kind === 'undo' ? state.steps.at(-1).before : state.steps[0].before;
        steps = kind === 'undo' ? state.steps.slice(0, -1) : [];
    }
    else
        throw new Error('Unknown operation.');

    return {before: current, after, steps, event: {kind, date}};
}
