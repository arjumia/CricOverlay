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
test('A wide gets an inline delivery cue once',()=>{
 const a={deliveryHistory:[],batStats:{}};
 const b={...a,deliveryHistory:[{label:'Wd+1'}]};
 assert.equal(cards(a,b)[0].rows[0][0],'WIDE');
 assert.equal(cards(b,b).length,0);
});
test('A wicket precedes dismissal details and a five wicket milestone',()=>{
 const a={wickets:4,bowler:'Ali',bowlStats:{Ali:{w:4}}};
 const b={wickets:5,dismissed:['Sam'],batStats:{Sam:{r:10,b:3}},bowlStats:{Ali:{w:5}}};
 assert.equal(cards(a,b).map(x=>x.title).join(','),'WICKET,LAST DISMISSAL,FIVE-WICKET HAUL');
});
