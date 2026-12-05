import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');const b=read('public/assets/js/broadcast-view.js'),s=read('public/assets/js/tournament-scoring.js');
test('Manual decisions route to original animation without changing scoring',()=>{const f=vm.runInNewContext(b.slice(b.indexOf('function animationEvent('),b.indexOf('let wicketAnimationKey='))+';animationEvent');for(const [title,event] of [['OUT','out'],['NOT OUT','notout'],['HAT-TRICK BALL','hattrick'],['FREE HIT','freehit']])assert.equal(f({title}),event);assert.equal(f({title:'PENDING'}),'pending');assert.match(read('public/graphics/wicket-animation/index.html'),/Object.hasOwn\(labels,m.event\)/)});
test('A pending legacy wicket cannot publish until it is resolved',async()=>{
 let calls=0;
 const c=vm.createContext({liveData:{scoring:{wickets:1,pendingWicket:true}},window:{CricBroadcast:{active:()=>true}},liveMsg(){},autoBroadcast(){calls++}});
 vm.runInContext(s.slice(s.indexOf('async function pushGraphic('),s.indexOf('const hideButton=')),c);
 await c.pushGraphic();assert.equal(calls,0);
 c.liveData.scoring.pendingWicket=false;await c.pushGraphic();assert.equal(calls,1);
 assert.equal(c.liveData.scoring.wickets,1);
});
test('Original bowling milestone thresholds and duration match supplied card',()=>{const c=vm.createContext({});vm.runInContext(read('public/assets/js/delivery-cards.js'),c);for(const n of [3,5,10]){const a={bowler:'B',bowlStats:{B:{w:n-1}}},z={bowler:'B',bowlStats:{B:{w:n}}};const card=c.deliveryCards(a,z).find(x=>x.milestoneEvent);assert.equal(card.milestoneEvent.milestone,n);assert.equal(c.automaticCardDuration(card),6000)}assert.match(b,/const duration=6000/);assert.match(read('public/graphics/milestone/index.html'),/translate\(0 88\.8\)/);assert.match(read('public/graphics/bowler-stats/index.html'),/translate\(0 88\.8\)/)});

test('FOUR, SIX and WICKET each replay their own animation and stop cleanly',()=>{
 const nodes=new Map(), timers=new Map();
 let timer=0;
 const item=()=>({children:[],dataset:{},style:{setProperty(){}},appendChild(n){this.children.push(n)},classList:{
  names:new Set(),remove(k){this.names.delete(k)},add(k){this.names.add(k)},toggle(k,v){if(v)this.names.add(k);else this.names.delete(k);}
 }});
 const $=id=>{if(!nodes.has(id))nodes.set(id,item());return nodes.get(id)};
 const html=read('public/graphics/wicket-animation/index.html');
 const win={addEventListener(){}};
 const ctx=vm.createContext({document:{getElementById:$,createElement:item},window:win,URLSearchParams,
  location:{search:'?live=1&match=live'},innerWidth:1280,innerHeight:720,
  setTimeout(fn,delay){assert.equal(delay,6000);timers.set(++timer,fn);return timer;},
  clearTimeout(id){timers.delete(id)}
 });
 vm.runInContext(html.match(/<script>([\s\S]+?)<\/script>/)[1],ctx);
 for(const [event,label] of [['four','FOUR!'],['six','SIX!'],['wicket','WICKET']]){
  win.playAnimation(event);
  assert.equal($('word').textContent,label);
  assert.equal($('fx').dataset.event,event);
  assert.ok($('fx').classList.names.has('play'));
  assert.equal(timers.size,1);
 }
 win.stopAnimation();
 assert.equal(timers.size,0);
 assert.ok(!$('fx').classList.names.has('play'));
 assert.match(html,/data-event="four"/);
 assert.match(html,/data-event="six"/);
});
