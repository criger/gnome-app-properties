// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import {box, button, group, readonly} from './widgets.js';

const EVENT_LABELS = Object.freeze
({
    save: 'Saved changes',
    undo: 'Undid last change',
    restore: 'Restored original',
});

export function createHistory(data, onRevert)
{
    const content = box();
    const history = group('Change history',
        'Backup data is retained per application. Restore never resets other applications.');

    if (!data.state.events.length)
        readonly(history, 'No recorded changes', '');
    for (const event of [...data.state.events].reverse().slice(0, 30))
        readonly(history, EVENT_LABELS[event.kind] ?? event.kind, event.date);
    readonly(history, 'Reversible changes', String(data.state.steps.length));
    content.append(history);

    const actions = box(false);
    const undo = button('Undo last change', () => onRevert('undo'));
    const restore = button('Restore original', () => onRevert('restore'), 'destructive-action');
    const canRevert = !data.conflict && data.state.steps.length > 0;
    undo.set_sensitive(canRevert);
    restore.set_sensitive(canRevert);
    actions.append(undo);
    actions.append(restore);
    content.append(actions);
    return content;
}
