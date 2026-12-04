import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const broadcast=readFileSync(new URL('../public/assets/js/broadcast-view.js',import.meta.url),'utf8');
const theme=readFileSync(new URL('../public/assets/js/theme2.js',import.meta.url),'utf8');
test('speed replaces bowling figures in all three scoreboards, not a floating box',()=>{
 assert.match(broadcast,/speed\.hidden=true;speed\.textContent=''/);
 assert.match(broadcast,/if\(!s\.ballSpeed&&\(side\|\|s\.chase\)\)/);
 assert.match(broadcast,/s\.ballSpeed\?s\.ballSpeed\+' KM\/H':s\['live-bowlstat'\]/);
 assert.match(broadcast,/if\(s\.ballSpeed\)txt\(s\.ballSpeed\+' KM\/H'[^;]+;else\{txt\(fig/);
 assert.match(theme,/if\(score\.ballSpeed\)label\(score\.ballSpeed\+' KM\/H'[^;]+;else\{label\(fig/);
});
