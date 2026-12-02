import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const normalize=vm.runInNewContext(readFileSync(new URL('../public/assets/js/theme2.js',import.meta.url),'utf8')+';themeTwoScore');
test('Theme 2 starts at zero, respects team order and preserves live scoring',()=>{
 assert.equal(normalize(null)['live-total'],'0-0');
 assert.equal(normalize({inningsStarted:false,team1:'A',team2:'B',batting:'B'}).bowling,'A');
 const live={inningsStarted:true,'live-total':'45-2'};assert.equal(normalize(live),live);
});
test('White panel selects pre-match, chase and completed innings messages',()=>{
 const messages=vm.runInNewContext(readFileSync(new URL('../public/assets/js/theme2.js',import.meta.url),'utf8')+';themeTwoMessages');
 assert.equal(messages({inningsStarted:false})[0],'WAITING FOR FIRST BALL');
 const s={target:101,chase:[12,6],rate:'8.50',boundaries:[6,2]};
 assert.ok(messages(s).includes('RRR: 12.00'));
 assert.equal(messages({...s,chase:[0,0],inningsEnded:true})[0],'TARGET REACHED');
 assert.ok(!messages({...s,chase:[12,0]}).some(x=>x.startsWith('RRR')));
});
