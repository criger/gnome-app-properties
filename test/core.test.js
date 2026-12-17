// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Cristhian Gertner

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assertDesktopId, patchDesktop, reconcileJournal, planChange} from '../src/core.js';
const sample='[Desktop Entry]\n# comment\nName=App\nName[nb]=Appen\nExec=app %U\nIcon=app\nX-Vendor=1\n[Desktop Action Test]\nName=Test\nExec=test\n';
const initial={steps:[],events:[],pending:null};
test('patch preserves other fields and actions',()=>assert.equal(patchDesktop(sample,{Icon:'/tmp/new.svg'}),sample.replace('Icon=app','Icon=/tmp/new.svg')));
test('insertion preserves CRLF',()=>assert.match(patchDesktop('[Desktop Entry]\r\nName=A\r\n[Other]\r\nX=Y',{Comment:'hello'}),/Comment=hello\r\n\[Other\]/));
test('reject unsafe keys, multiline, traversal, duplicates',()=>{assert.throws(()=>patchDesktop(sample,{Exec:'bad'}));assert.throws(()=>patchDesktop(sample,{Name:'a\nb'}));assert.throws(()=>assertDesktopId('../bad.desktop'));assert.throws(()=>patchDesktop('[Desktop Entry]\nName=A\nName=B\n',{Name:'C'}));});
test('undo new override restores absence',()=>{const p=planChange(initial,null,sample,'save','now');const s=reconcileJournal({...initial,pending:p},sample);assert.equal(planChange(s,sample,null,'undo','now').after,null);});
test('restore existing local file byte for byte',()=>{const p=planChange(initial,sample,'new','save','now');const s=reconcileJournal({...initial,pending:p},'new');assert.equal(planChange(s,'new',null,'restore','now').after,sample);});
test('recovery and conflict detection',()=>{const p=planChange(initial,null,sample,'save','now');assert.equal(reconcileJournal({...initial,pending:p},null).steps.length,0);assert.throws(()=>reconcileJournal({...initial,pending:p},'foreign'));const s=reconcileJournal({...initial,pending:p},sample);assert.throws(()=>planChange(s,'foreign','next','save','now'));});
