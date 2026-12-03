import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDraft} from '../review.mjs';
const now=Date.parse('2026-12-03T12:00:00Z');
const draft={title:'Example note',text:'Synthetic review material',repo:'example',sha:'a'.repeat(40),observedAt:'2026-12-03T11:00:00Z'};
test('valid format remains a draft without approval or verification',()=>{const r=reviewDraft(draft,now);assert.equal(r.status,'DRAFT_FORMAT_VALID');assert.equal(r.authority,'NONE');assert.equal(r.evidence,'UNVERIFIED');assert.equal(r.text,draft.text);});
test('invalid source, stale and future observations fail canonical validation',()=>{for(const patch of [{repo:'owner/other'},{sha:'123'},{observedAt:'2026-12-01T12:00:00Z'},{observedAt:'2026-12-04T12:00:00Z'}])assert.equal(reviewDraft({...draft,...patch},now).status,'DRAFT_FORMAT_INVALID');});
test('canonical title and body limits remain enforced',()=>{for(const patch of [{title:'x'.repeat(151)},{title:'a\nb'},{text:' '},{text:'x'.repeat(20001)}])assert.equal(reviewDraft({...draft,...patch},now).status,'DRAFT_FORMAT_INVALID');});
test('untrusted text is returned only as plain text, never a publishable HTML payload',()=>{const r=reviewDraft({...draft,text:'<b>example</b>',approved:true},now);assert.equal(r.text,'<b>example</b>');assert.equal(r.authority,'NONE');assert.equal('html' in r,false);});

import {readFileSync} from 'node:fs';
test('native bundle uses byte-identical canonical validation source',()=>{const source=readFileSync(new URL('../../tools/publishing-audience-reference/field-note.mjs',import.meta.url));const bundled=readFileSync(new URL('../generated/field-note.mjs',import.meta.url));assert.deepEqual(bundled,source);});
