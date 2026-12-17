// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import {hasAdvancedChanges} from './fields.js';

export class PropertiesController
{
    constructor(data, mutate, render, confirm, reportError)
    {
        this.data = data;
        this.mutate = mutate;
        this.render = render;
        this.confirm = confirm;
        this.reportError = reportError;
        this.fields = {};
    }

    values()
    {
        return Object.fromEntries(Object.entries(this.fields).map(([key, field]) => [key, field.getValue()]));
    }

    changes()
    {
        return Object.fromEntries(Object.entries(this.values())
            .filter(([key, value]) => value !== this.data.values[key]));
    }

    isDirty()
    {
        return Object.keys(this.changes()).length > 0;
    }

    navigate(callback)
    {
        if (this.isDirty())
            this.confirm('Discard unsaved changes?', 'Your launcher has not been changed.', 'Discard', callback);
        else
            callback();
    }

    apply()
    {
        const changes = this.changes();
        if (!Object.keys(changes).length || this.data.conflict)
            return;

        const save = () => this.perform('save', changes,
            'Changes saved. Some running applications may need a restart.');
        if (hasAdvancedChanges(changes))
        {
            this.confirm('Apply advanced changes?',
                'Launch configuration can affect startup, D-Bus activation, menu visibility or window grouping. A backup will be written before saving. Use History to undo or restore.',
                'Apply changes', save);
        }
        else
            save();
    }

    revert(kind)
    {
        const restore = kind === 'restore';
        const body = (restore ? 'All changes made by this editor for this application will be reverted.' :
            'The previous launcher revision will be restored.') +
            (this.isDirty() ? ' Unsaved edits will be discarded.' : '');

        this.confirm(restore ? 'Restore original launcher?' : 'Undo the last change?', body,
            restore ? 'Restore' : 'Undo', () => this.perform(kind, {},
                restore ? 'Original launcher restored.' : 'Last change undone.'), restore);
    }

    perform(kind, changes, message)
    {
        try
        {
            this.mutate(this.data, kind, changes);
            this.render(this.data.id, message);
        }
        catch (error)
        {
            this.reportError(error.message);
        }
    }
}
