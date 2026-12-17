// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

export function assertDesktopId(id) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_][A-Za-z0-9_.@+-]*\.desktop$/.test(id) || id.length > 240)
        throw new Error('Unsupported desktop ID.');
    return id;
}

export function patchDesktop(text, changes) {
    const editable = new Set(['Name', 'Comment', 'Icon']);
    const lines = text.split(/(?<=\n)/);
    const ending = text.includes('\r\n') ? '\r\n' : '\n';
    let start = -1, end = lines.length;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].replace(/\r?\n$/, '');
        if (line === '[Desktop Entry]') {
            if (start !== -1) throw new Error('Duplicate Desktop Entry group.');
            start = i;
        } else if (start !== -1 && end === lines.length && /^\[.*\]$/.test(line)) end = i;
    }
    if (start < 0) throw new Error('Missing Desktop Entry group.');
    const missing = [];
    for (const [key, value] of Object.entries(changes)) {
        if (!editable.has(key) || typeof value !== 'string' || /[\x00-\x1f\x7f]/.test(value) || (key === 'Name' && !value.trim()))
            throw new Error('Invalid value for ' + key + '.');
        const indexes = [];
        for (let i = start + 1; i < end; i++)
            if (lines[i].match(/^\s*([^=]+?)\s*=/)?.[1] === key) indexes.push(i);
        if (indexes.length > 1) throw new Error('Duplicate ' + key + ' key.');
        const escaped = value.replace(/\\/g, '\\\\').replace(/^ +| +$/g, s => '\\s'.repeat(s.length));
        if (indexes.length) {
            const i = indexes[0];
            const eol = lines[i].match(/\r?\n$/)?.[0] ?? '';
            lines[i] = key + '=' + escaped + eol;
        } else missing.push(key + '=' + escaped + ending);
    }
    if (missing.length) {
        if (!lines[end - 1].endsWith('\n')) lines[end - 1] += ending;
        lines.splice(end, 0, ...missing);
    }
    return lines.join('');
}

export function reconcileJournal(state, current) {
    if (!state.pending) return state;
    const p = state.pending;
    if (current === p.after) return {...state, steps:p.steps, events:[...state.events, p.event].slice(-100), pending:null};
    if (current === p.before) return {...state,pending:null};
    throw new Error('An interrupted change conflicts with the current launcher. No files were changed.');
}

export function planChange(state, current, next, kind, date) {
    if (state.steps.length && current !== state.steps.at(-1).after)
        throw new Error('Launcher changed outside Application Properties. Refusing to overwrite it.');
    let steps, after;
    if (kind === 'save') {
        if (current === next) return null;
        if (state.steps.length >= 100) throw new Error('History limit reached. Restore original before editing again.');
        after = next;
        steps = [...state.steps, {before:current,after,date}];
    } else if (kind === 'undo' || kind === 'restore') {
        if (!state.steps.length) return null;
        after = kind === 'undo' ? state.steps.at(-1).before : state.steps[0].before;
        steps = kind === 'undo' ? state.steps.slice(0,-1) : [];
    } else throw new Error('Unknown operation.');
    return {before:current,after,steps,event:{kind,date}};
}
