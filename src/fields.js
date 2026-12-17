// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

export const GENERAL_FIELDS = Object.freeze
([
    ['Name', 'Application name'],
    ['Comment', 'Description'],
    ['Icon', 'Icon name or absolute path'],
]);

export const ADVANCED_FIELDS = Object.freeze
([
    ['Exec', 'Command'],
    ['Path', 'Working directory'],
    ['TryExec', 'TryExec'],
    ['StartupWMClass', 'Window class'],
    ['Terminal', 'Terminal'],
    ['DBusActivatable', 'D-Bus activation'],
    ['Categories', 'Categories'],
]);

export const EDITABLE_KEYS = Object.freeze
([
    ...GENERAL_FIELDS.map(([key]) => key),
    ...ADVANCED_FIELDS.map(([key]) => key),
]);

export const BOOLEAN_KEYS = Object.freeze(['Terminal', 'DBusActivatable']);

export function validateField(key, value)
{
    if (!EDITABLE_KEYS.includes(key) || typeof value !== 'string' ||
        /[\x00-\x1f\x7f]/.test(value))
        throw new Error('Invalid value for ' + key + '.');

    if (key === 'Name' && !value.trim())
        throw new Error('Application name cannot be empty.');

    if (BOOLEAN_KEYS.includes(key) && !['', 'true', 'false'].includes(value))
        throw new Error(key + ' must be true, false or unset.');

    if (key === 'Categories' && value &&
        !/^(?:[A-Za-z0-9-]+;)+$/.test(value))
        throw new Error('Categories must be semicolon-separated, e.g. Utility;FileManager;.');

    if (key === 'Path' && value && !value.startsWith('/'))
        throw new Error('Working directory must be an absolute path.');

    if (key === 'TryExec' && value && value.includes('/') && !value.startsWith('/'))
        throw new Error('TryExec must be an executable name or absolute path.');

    if (key === 'Exec' && value)
        validateExecFieldCodes(value);
}

export function validateExecFieldCodes(command)
{
    let fileCodes = 0;
    for (let i = 0; i < command.length; i++)
    {
        if (command[i] !== '%')
            continue;

        const code = command[++i];
        if (!code || !'fFuUick%'.includes(code))
            throw new Error('Invalid or deprecated Exec field code. Use %% for a literal percent.');

        if ('fFuU'.includes(code))
            fileCodes++;
    }

    if (fileCodes > 1)
        throw new Error('Exec may contain at most one of %f, %F, %u or %U.');
}

export function changedFields(original, proposed)
{
    const changes = {};
    for (const [key, value] of Object.entries(proposed))
    {
        if (!EDITABLE_KEYS.includes(key))
            throw new Error('Unsupported editable field: ' + key);
        if (value !== original[key])
        {
            validateField(key, value);
            changes[key] = value;
        }
    }
    return changes;
}

export function hasAdvancedChanges(changes)
{
    return ADVANCED_FIELDS.some(([key]) => Object.hasOwn(changes, key));
}

export function validateLaunchCombination(values)
{
    if (!values.Exec.trim() && values.DBusActivatable !== 'true')
        throw new Error('Exec is required unless D-Bus activation is enabled.');
}
