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
test('Routine runs and extras do not queue delivery cards',()=>{
 const a={runs:0,deliveryHistory:[],batStats:{}};
 for(const label of ['0','1','2','3','5','Wd+1','Nb','2B','1LB']){
  const b={...a,runs:Number(label)||0,deliveryHistory:[{label,noBall:label==='Nb'}]};
  assert.equal(cards(a,b).length,0,label);
 }
});
test('Each boundary routes independently and wicket wins on the same delivery',()=>{
 assert.equal(cards({fours:0},{fours:1})[0].rows[0][0],'FOUR');
 assert.equal(cards({sixes:0},{sixes:1})[0].rows[0][0],'SIX');
 assert.equal(cards({wickets:0,fours:0},{wickets:1,fours:1})[0].title,'WICKET');
});
test('A wicket precedes dismissal details and a five wicket milestone',()=>{
 const a={wickets:4,bowler:'Ali',bowlStats:{Ali:{w:4}}};
 const b={wickets:5,dismissed:['Sam'],batStats:{Sam:{r:10,b:3}},bowlStats:{Ali:{w:5}}};
 assert.equal(cards(a,b).map(x=>x.title).join(','),'WICKET,LAST DISMISSAL,FIVE-WICKET HAUL');
});
