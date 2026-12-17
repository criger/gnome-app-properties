// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PropertiesController} from '../src/properties-controller.js';

function fixture(values)
{
    const writes = [];
    const confirmations = [];
    const errors = [];
    const renders = [];
    const data = {id: 'fixture.desktop', values: {Icon: 'old', Exec: 'app'}, conflict: ''};
    const controller = new PropertiesController(data,
        (...args) => writes.push(args),
        (...args) => renders.push(args),
        (...args) => confirmations.push(args),
        error => errors.push(error));
    controller.fields = Object.fromEntries(Object.entries(values).map(([key, value]) =>
        [key, {getValue: () => value}]));
    return {controller, writes, confirmations, errors, renders};
}

test('icon change applies without advanced confirmation', () =>
{
    const {controller, writes, confirmations} = fixture({Icon: 'new', Exec: 'app'});
    controller.apply();
    assert.equal(confirmations.length, 0);
    assert.equal(writes.length, 1);
    assert.deepEqual(writes[0][2], {Icon: 'new'});
});

test('advanced change is not written until explicit confirmation', () =>
{
    const {controller, writes, confirmations} = fixture({Icon: 'new', Exec: '/bin/true'});
    controller.apply();
    assert.equal(writes.length, 0);
    assert.equal(confirmations.length, 1);
    confirmations[0][3]();
    assert.deepEqual(writes[0][2], {Icon: 'new', Exec: '/bin/true'});
});

test('navigation and no-op apply never persist edits', () =>
{
    const {controller, writes, confirmations} = fixture({Icon: 'old', Exec: 'app'});
    controller.apply();
    assert.equal(writes.length, 0);
    controller.navigate(() => {});
    assert.equal(confirmations.length, 0);
    const dirty = fixture({Icon: 'new'});
    dirty.controller.navigate(() => {});
    assert.equal(dirty.confirmations.length, 1);
    assert.equal(dirty.writes.length, 0);
});
