import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const cards=vm.runInNewContext(readFileSync(new URL('../public/assets/js/delivery-cards.js',import.meta.url),'utf8')+';deliveryCards');
test('A boundary crossing two milestones shows each once',()=>{
 const before={striker:'Sam',runs:98,batStats:{Sam:{r:48}}};
 const after={fours:1,runs:102,batStats:{Sam:{r:52}},batting:'Blue'};
 assert.equal(cards(before,after).map(c=>c.title).join(','),'BOUNDARY,BATTING MILESTONE,TEAM MILESTONE');
 assert.equal(cards(after,after).length,0);
});
