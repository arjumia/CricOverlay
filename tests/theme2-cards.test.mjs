import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/assets/js/broadcast-view.js',import.meta.url),'utf8');
test('Theme 2 plays a boundary, then a milestone, then restores the selected graphic',()=>{
 const env={root:{dataset:{theme:'theme2'}},centerEvents:new Set(['BOUNDARY']),Date:{now:()=>env.time}};
 const select=vm.runInNewContext(source.slice(source.indexOf('function currentCard'),source.indexOf('let themeTwoPhase'))+';currentCard',env);
 const state={card:{title:'MATCH SUMMARY'},events:{start:1000,cards:[{title:'BOUNDARY'},{title:'BATTING MILESTONE'}]}};
 for(const [time,title] of [[1000,'BOUNDARY'],[7000,'BATTING MILESTONE'],[13000,'MATCH SUMMARY']]){
  env.time=time;assert.equal(select(state).title,title);
 }
 state.events=null;state.card=null;assert.equal(select(state),null);
});
