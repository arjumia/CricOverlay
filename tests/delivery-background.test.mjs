import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('reference delivery circles draw directly over clean artwork without solid purple patch',()=>{
 const source=readFileSync(new URL('../public/assets/js/broadcast-view.js',import.meta.url),'utf8');
 assert.ok(!source.includes('fillRect(1098,39,354,40)'));
 assert.match(source,/reference-clean\.png\?v=patchfree20261205/);
 assert.match(source,/ctx\.arc\(x,55,13,0,Math\.PI\*2\)/);
});
