import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs, {readFileSync} from 'node:fs';

// Consolidated graphics regression tests. Original suites retain separate lexical scopes.
// Original: worm-chart.test.mjs
{
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),s=read('public/assets/js/tournament-scoring.js'),ctx=vm.createContext({allStages:t=>[t]});vm.runInContext(s.slice(s.indexOf('function wormChartData('),s.indexOf('function graphicData(')),ctx);
const t={name:'Cup',location:'Ground',stage:'Final'},d=(runs,legal=true,label=String(runs))=>({runs,legal,label}),first={batting:'B',runs:10,balls:7,wickets:1,started:true,deliveryHistory:[d(1),d(4),d(1,false,'Wd'),d(0,true,'W'),d(1),d(1),d(1),d(1)]},m={team1:'A',team2:'B',overs:10,scoring:{...first,inningsNumber:1}};
test('Worm maps first batting team, extras, partial over and exact wicket position',()=>{const p=ctx.wormChartData(t,m,0);assert.equal(p.teamA.name,'B');assert.equal(p.teamA.progress[0].balls,6);assert.equal(p.teamA.progress[0].runs,9);assert.equal(p.teamA.progress[1].balls,7);assert.equal(p.teamA.wicketEvents[0].balls,3);assert.equal(p.teamA.wicketEvents[0].runs,6);assert.equal(p.teamA.historyIncomplete,false);assert.equal(p.teamB.progress.length,0)});
test('Worm preserves first innings and recalculates after undo',()=>{const chase={batting:'A',inningsNumber:2,runs:4,balls:1,wickets:0,deliveryHistory:[d(4)]},match={...m,innings:[first],scoring:chase};const p=ctx.wormChartData(t,match,0);assert.equal(p.teamA.score,10);assert.equal(p.teamB.progress[0].runs,4);assert.equal(ctx.wormChartData(t,{...match,scoring:{...chase,runs:0,balls:0,deliveryHistory:[]}},0).teamB.progress.length,0);assert.equal(ctx.wormChartData(t,{...m,scoring:{...first,deliveryHistory:[]}},0).teamA.historyIncomplete,true)});
test('Worm iframe bridge sends live data and hide, replacement enabled',()=>{const messages=[],frame={contentWindow:{postMessage:m=>messages.push(m)},addEventListener:(e,f)=>frame.load=f},b=read('public/assets/js/broadcast-view.js'),c=vm.createContext({$:()=>frame,location:{origin:'https://example.test'}});vm.runInContext(b.slice(b.indexOf('let wormState='),b.indexOf('let partnershipState=')),c);assert.equal(c.syncWorm({title:'LINE',wormChart:ctx.wormChartData(t,m,0)}),true);assert.equal(messages.at(-1).type,'CRICOVERLAY_WORM_CHART');frame.load();assert.equal(messages.at(-1).data.visible,true);assert.equal(c.syncWorm(null),false);assert.equal(messages.at(-1).data.visible,false);assert.match(read('public/overlay.html'),/graphics\/worm-chart\/index.html\?live=1/);assert.match(s,/replacementGraphics=new Set\([^\n]+,'LINE'\]/)});
test('Worm SVG draws partial over and wicket marker at exact legal-ball coordinate',()=>{const nodes=new Map(),node=()=>({attrs:{},children:[],textContent:'',setAttribute(k,v){this.attrs[k]=v},getComputedTextLength(){return this.textContent.length*12},replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)},classList:{toggle(k,v){this.visible=v}}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},win={addEventListener(){}};const c=vm.createContext({document:{getElementById:get,createElementNS:node},window:win,URLSearchParams,location:{search:'?live=1&visible=false',origin:'https://example.test'},requestAnimationFrame:f=>f()});vm.runInContext(read('public/graphics/worm-chart/index.html').match(/<script>([\s\S]*?)<\/script>/)[1],c);win.updateOverlay({...ctx.wormChartData(t,m,0),visible:true});assert.equal(get('pointsA').children.length,2);assert.equal(get('pointsA').children[1].attrs.cx,523);assert.equal(get('wicketsA').children[0].attrs.cx,447);assert.equal(get('wicketsA').children[1].textContent,'W');assert.equal(get('pathB').attrs.d,'');assert.equal(get('card').classList.visible,true);win.updateOverlay({visible:false});assert.equal(get('card').classList.visible,false)});
}

// Original: manhattan-chart.test.mjs
{
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),s=read('public/assets/js/tournament-scoring.js'),ctx=vm.createContext({allStages:t=>[t]});vm.runInContext(s.slice(s.indexOf('function wormChartData('),s.indexOf('function graphicData(')),ctx);
const t={name:'Cup',location:'Ground',stage:'Final'},d=(runs,legal=true,label=String(runs))=>({runs,legal,label}),first={batting:'B',runs:12,balls:7,wickets:1,started:true,deliveryHistory:[d(1),d(4),d(1,false,'Wd'),d(0,true,'W'),d(1),d(1),d(1),d(2,false,'Wd'),d(1)]},m={team1:'A',team2:'B',overs:10,scoring:{...first,inningsNumber:1}};
test('Manhattan per-over runs include extras after boundary, wicket position and partial over',()=>{const p=ctx.manhattanChartData(t,m,0);assert.equal(p.teamA.name,'B');assert.deepEqual(Array.from(p.teamA.overRuns),[9,3]);assert.equal(p.teamA.wicketEvents[0].overRuns,6);assert.equal(p.teamA.wicketEvents[0].ball,3);assert.equal(p.teamB.overRuns.length,0)});
test('Manhattan retains first innings and updates second innings after undo',()=>{const chase={batting:'A',inningsNumber:2,runs:4,balls:1,wickets:0,deliveryHistory:[d(4)]},match={...m,innings:[first],scoring:chase};const p=ctx.manhattanChartData(t,match,0);assert.deepEqual(Array.from(p.teamA.overRuns),[9,3]);assert.deepEqual(Array.from(p.teamB.overRuns),[4]);assert.equal(ctx.manhattanChartData(t,{...match,scoring:{...chase,runs:0,balls:0,deliveryHistory:[]}},0).teamB.overRuns.length,0);assert.equal(ctx.manhattanChartData(t,{...m,scoring:{...first,deliveryHistory:[]}},0).teamA.historyIncomplete,true)});
test('Manhattan bridge shows and hides original iframe, replacement enabled',()=>{const messages=[],frame={contentWindow:{postMessage:m=>messages.push(m)},addEventListener:(e,f)=>frame.load=f},b=read('public/assets/js/broadcast-view.js'),c=vm.createContext({$:()=>frame,location:{origin:'https://example.test'}});vm.runInContext(b.slice(b.indexOf('let manhattanState='),b.indexOf('let wormState=')),c);assert.equal(c.syncManhattan({title:'BAR',manhattanChart:ctx.manhattanChartData(t,m,0)}),true);assert.equal(messages.at(-1).type,'CRICOVERLAY_MANHATTAN_CHART');frame.load();assert.equal(messages.at(-1).data.visible,true);assert.equal(c.syncManhattan(null),false);assert.equal(messages.at(-1).data.visible,false);assert.match(read('public/overlay.html'),/graphics\/manhattan-chart\/index.html\?live=1/);assert.match(s,/replacementGraphics=new Set\([^\n]+,'BAR','LINE'\]/)});
test('Manhattan SVG renders per-over bars and wicket marker using per-over scale',()=>{const nodes=new Map(),node=()=>({attrs:{},children:[],textContent:'',setAttribute(k,v){this.attrs[k]=v},getComputedTextLength(){return this.textContent.length*12},replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)},classList:{toggle(k,v){this.visible=v}}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},win={addEventListener(){}};const c=vm.createContext({document:{getElementById:get,createElementNS:node},window:win,URLSearchParams,location:{search:'?live=1&visible=false',origin:'https://example.test'},requestAnimationFrame:f=>f()});vm.runInContext(read('public/graphics/manhattan-chart/index.html').match(/<script>([\s\S]*?)<\/script>/)[1],c);win.updateOverlay({...ctx.manhattanChartData(t,m,0),visible:true});assert.equal(get('barsA').children.length,4);assert.equal(get('barsA').children[1].textContent,'9');assert.equal(get('barsB').children.length,0);assert.equal(get('wicketsA').children[0].attrs.cy,560);assert.equal(get('wicketsA').children[2].textContent,'1.3');assert.equal(get('card').classList.visible,true);win.updateOverlay({visible:false});assert.equal(get('card').classList.visible,false)});
}

// Original: chart-active-batting.test.mjs
{
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const chart of ['worm-chart','manhattan-chart'])test(`${chart}: both team names in both innings, yet-to-bat status and bounded long names`,()=>{
 const nodes=new Map(),node=()=>({attrs:{},children:[],textContent:'',setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},getComputedTextLength(){return Number(this.attrs.textLength)||this.textContent.length*Number(this.attrs['font-size']||26)*.60},replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)},classList:{toggle(){}}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},win={addEventListener(){}};
 const c=vm.createContext({document:{getElementById:get,createElementNS:node},window:win,URLSearchParams,location:{search:'?live=1',origin:'https://example.test'},requestAnimationFrame:f=>f()});
 vm.runInContext(read(`public/graphics/${chart}/index.html`).match(/<script>([\s\S]*?)<\/script>/)[1],c);
 const a={name:'NAGESWARI CRICKET ACADEMY AND SPORTS CLUB',score:125,wickets:4,overs:15.3,progress:[{balls:6,runs:5}],overRuns:[5]},b={name:'KURIGRAM DISTRICT CRICKET ASSOCIATION AND SPORTS CLUB',score:0,wickets:0,overs:0,progress:[],overRuns:[]};
 win.updateOverlay({innings:1,activeTeam:a.name,teamA:a,teamB:b});
 assert.equal(get('teamAName').textContent,a.name);assert.equal(get('teamBName').textContent,b.name);assert.equal(get('teamBDot').attrs.display,'inline');assert.equal(get('teamBScore').textContent,'YET TO BAT');assert.ok(get('teamAName').getComputedTextLength()<=280.01);assert.ok(get('teamBName').getComputedTextLength()<=280.01);
 win.updateOverlay({innings:2,activeTeam:b.name,teamA:a,teamB:{...b,score:10,overs:1,progress:[{balls:6,runs:10}],overRuns:[10]}});
 assert.equal(get('teamAName').textContent,a.name);assert.match(get('teamAScore').textContent,/125\/4/);assert.equal(get('teamBName').textContent,b.name);assert.match(get('teamBScore').textContent,/10\/0/);assert.equal(get('teamBDot').attrs.display,'inline');assert.ok(get('teamBName').getComputedTextLength()<=280.01);assert.ok(get('teamAName').getComputedTextLength()<=280.01);assert.match(get('inningsLabel').textContent,/2ND INNINGS/);
 for(const [name,score] of [['teamAName','teamAScore'],['teamBName','teamBScore']]){assert.equal(get(score).attrs['text-anchor'],'middle');assert.ok(Math.abs(Number(get(score).attrs.x)-Number(get(name).attrs.x)-get(name).getComputedTextLength()/2)<.01);assert.ok(Number(get(score).attrs.y)>Number(get(name).attrs.y));}
 win.updateOverlay({innings:2,teamA:{...a,name:'ABC'},teamB:{...b,name:'XYZ'}});
 for(const [name,score] of [['teamAName','teamAScore'],['teamBName','teamBScore']])assert.ok(Math.abs(Number(get(score).attrs.x)-Number(get(name).attrs.x)-get(name).getComputedTextLength()/2)<.01);
 win.updateOverlay({innings:1,teamA:a,teamB:b});assert.equal(get('teamAName').textContent,a.name);assert.equal(get('teamBName').textContent,b.name);assert.equal(get('teamBScore').textContent,'YET TO BAT');
});
}

// Original: mini-left-alignment.test.mjs
{
const read=p=>readFileSync(p,'utf8');
test('Standard compact SVG cards use the left slot and milestone is centered',()=>{
 for(const card of ['last-wicket','bowler-stats','partnership','tour-boundaries','milestone']){
  const h=read(`public/graphics/${card}/index.html`);
  const x=card==='milestone'?700:46;
  assert.match(h,new RegExp(`<rect x="${x}" y="678" width="520" height="162"`));
  assert.match(h,/translate\(0 88\.8\)/);
 }
 const css=read('public/assets/css/broadcast.css');
 assert.match(css,/left:calc\(\(100cqw - min\(100cqw,177\.7778cqh\)\)\/2/);
});
}

// Original: uniform-mini.test.mjs
{
const read=p=>readFileSync(p,'utf8');
test('Horizontal mini SVG cards use the same dark 520 by 162 frame',()=>{for(const name of ['last-wicket','milestone','bowler-stats','tour-boundaries','partnership']){const h=read(`public/graphics/${name}/index.html`);assert.match(h,/<rect[^>]*width="520" height="162"[^>]*fill="#102C22"/);}});
test('HTML leader and weather cards share proportional 520 by 162 dimensions',()=>{const css=read('public/assets/css/broadcast.css');assert.match(css,/#broadcast-output #graphic:is\(\.leader,\.weather-card\)\{\s*width:min\(27\.083333cqw,48\.148148cqh\);height:min\(15cqh,8\.4375cqw\)/);});
}

// Original: graphics-audit-regression.test.mjs
{
const read=p=>fs.readFileSync(p,'utf8'),b=read('public/assets/js/broadcast-view.js'),s=read('public/assets/js/tournament-scoring.js'),css=read('public/assets/css/broadcast.css');
const mini=['LAST WICKET','TOP RUN SCORER','TOP WICKET TAKER','PARTNERSHIP','MILESTONE','BOWLER STATS','BATTING STATS','LAST DISMISSAL','BATTING MILESTONE','FIVE-WICKET HAUL','BOWLING MILESTONE','TEAM MILESTONE','TOUR BOUNDARIES','WEATHER'];
test('All compact stats keep the live score in every theme, including an auto card over a manual replacement',()=>{let card=null;const frame={hidden:false},root={dataset:{theme:'reference'},classList:{toggle(){}}};const replacements=vm.runInNewContext(b.match(/const replacements=(new Set\(\[[^\]]+\]\))/)[1]);const controller=vm.runInNewContext(s.match(/const replacementGraphics=(new Set\(\[[^\]]+\]\))/)[1]);const c=vm.createContext({currentCard:()=>card,$:()=>frame,replacements,root,animationEvent:()=>null});vm.runInContext(b.slice(b.indexOf('function isCompactCard('),b.indexOf('function draw(')),c);for(const theme of ['reference','theme2','cpl']){root.dataset.theme=theme;for(const title of mini){card={title};assert.equal(replacements.has(title),false);assert.equal(controller.has(title),false);for(const scoreVisible of [true,false]){c.syncFrame({inningsStarted:true,scoreVisible});assert.equal(frame.hidden,false,title)}}card={title:'MATCH SUMMARY'};c.syncFrame({inningsStarted:true,scoreVisible:true});assert.equal(frame.hidden,true);card={title:'WEATHER'};c.syncFrame({inningsStarted:true,scoreVisible:true,customText:'NEWS'});assert.equal(frame.hidden,true)}});
test('Rapid graphics switching exposes at most one iframe; clear hides all',()=>{const frames=['last-wicket-frame','worm-frame','manhattan-frame'].map(id=>{const classes=new Set();return {id,classList:{contains:k=>classes.has(k),toggle(k,v){if(v)classes.add(k);else classes.delete(k)}}}});const ctx=vm.createContext({root:{querySelectorAll:()=>frames}});vm.runInContext(b.slice(b.indexOf('function setGraphicSurface('),b.indexOf('// Fit actual text')),ctx);for(const id of ['last-wicket-frame','worm-frame','manhattan-frame','last-wicket-frame',null]){ctx.setGraphicSurface(id);assert.deepEqual(frames.filter(f=>f.classList.contains('graphic-active')).map(f=>f.id),id?[id]:[])}assert.match(css,/iframe\{[^}]+visibility:hidden\}/);assert.match(css,/iframe\.graphic-active\{visibility:visible\}/)});
test('Manhattan labels have a bounded width smaller than their paired bar spacing',()=>{const src=read('public/graphics/manhattan-chart/index.html');const node=()=>({attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v},getComputedTextLength(){return String(this.textContent).length*12},replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)}});const c=vm.createContext({document:{createElementNS:node},num:Number});vm.runInContext(src.slice(src.indexOf('function addSvg('),src.indexOf('function drawAxes('))+src.slice(src.indexOf('function drawBars('),src.indexOf('function drawWicketMarks(')),c);const a=node(),z=node(),slot=1140/50;c.drawBars(a,Array(50).fill(25),50,30,'barA',-slot*.22);c.drawBars(z,Array(50).fill(23),50,30,'barB',slot*.22);const labels=[...a.children.filter((_,i)=>i%2),...z.children.filter((_,i)=>i%2)];assert.equal(labels.length,100);for(const l of labels)assert.ok(Number(l.attrs.textLength)<=slot*.40)});
}

// Original: edge-layout.test.mjs
{
const css=fs.readFileSync('public/assets/css/broadcast.css','utf8'),js=fs.readFileSync('public/assets/js/broadcast-view.js','utf8'),styles=fs.readFileSync('public/assets/css/styles.css','utf8');
test('shared programme fills the viewport and fits the score and compact cards above the bottom edge',()=>{
 assert.match(css,/#broadcast-output\{position:fixed;inset:0;container-type:size/);
 assert.match(css,/left:0;right:0;width:100%;bottom:2cqh;height:var\(--score-height\)/);
 assert.match(css,/--score-height:min\(10cqh,5\.625cqw\)/);
 assert.match(css,/iframe\.score-adjacent\{[^}]+bottom:calc\(var\(--card-bottom\)/);
});
test('reference canvas discards empty delivery slots',()=>assert.match(js,/s\.deliveries\.filter\(v=>String\(v\?\?''\)\.trim\(\)\)\.slice\(-8\)/));
test('scoring dialogs have symmetric viewport safe margins',()=>assert.match(styles,/#live-match-dialog\{position:fixed;inset:0;margin:auto;max-height:calc\(100dvh - 32px\)/));
}

// Original: delivery-background.test.mjs
{
test('reference delivery circles draw directly over clean artwork without solid purple patch',()=>{
 const source=readFileSync(new URL('../public/assets/js/broadcast-view.js',import.meta.url),'utf8');
 assert.ok(!source.includes('fillRect(1098,39,354,40)'));
 assert.match(source,/reference-clean\.png\?v=patchfree20261205/);
 assert.match(source,/ctx\.arc\(x,55,13,0,Math\.PI\*2\)/);
});
}

// Original: drone-wagon.test.mjs
{
const b=fs.readFileSync('public/assets/js/broadcast-view.js','utf8');
const svgNode=(tag,a,t)=>({tag,a,t,children:[],append(...n){this.children.push(...n)},setAttribute(k,v){this.a[k]=v}});const ctx=vm.createContext({svgNode});vm.runInContext(b.slice(b.indexOf('function renderFieldGraphic('),b.indexOf('function renderWagon(')),ctx);
test('wagon uses original stadium photograph without crop or redundant labels',()=>{const g=ctx.renderFieldGraphic({kind:'wagon-3d',shots:[]});assert.equal(g.a.viewBox,'0 0 1672 941');assert.equal(g.a.preserveAspectRatio,'xMidYMid meet');assert.equal(g.children.length,1);const img=g.children[0];assert.equal(img.tag,'image');assert.equal(img.a.href,'assets/images/wagon-stadium.jpg');assert.equal(img.a.width,1672);assert.equal(img.a.height,941);assert.ok(fs.statSync('public/'+img.a.href).size>100000);});
test('wagon four reaches photographed rope and six extends beyond it, with prior colors and animation',()=>{for(let i=0;i<32;i++){const angle=i*Math.PI/16;const g=ctx.renderFieldGraphic({kind:'wagon-3d',shots:[{runs:4,angle},{runs:6,angle}]});const [four,six]=g.children.filter(n=>n.tag==='path');assert.equal(four.a.stroke,'#1659e8');assert.equal(six.a.stroke,'#fcd34d');assert.match(four.a.d,/^M836 412 L/);assert.match(six.a.d,/^M836 412 Q/);assert.equal(six.a.pathLength,'1');const [x,y]=four.a.d.split(' L')[1].split(' ').map(Number);assert.ok(Math.abs(((x-836)/497)**2+((y-456)/348)**2-1)<1e-10);const [sx,sy]=six.a.d.split(' ').slice(-2).map(Number);assert.ok(((sx-836)/497)**2+((sy-456)/348)**2>1);assert.ok(sx>=0&&sx<=1672&&sy>=0&&sy<=941);}});
test('player-position still uses its original separate field and markers',()=>{const g=ctx.renderFieldGraphic({kind:'field-position',positions:[{x:.3,y:-.2}]});assert.equal(g.a.viewBox,'0 0 320 320');assert.ok(!g.children.some(n=>n.tag==='image'));assert.ok(g.children.some(n=>n.tag==='circle'&&n.a.fill==='#dc2028'));});
}

// Original: real-field.test.mjs
{
{
const b=fs.readFileSync('public/assets/js/broadcast-view.js','utf8');
test('score hides for requested animations in all themes and restores afterward',()=>{let card=null;const frame={hidden:false};const ctx=vm.createContext({currentCard:()=>card,$:()=>frame,replacements:new Set(['MATCH SUMMARY']),root:{dataset:{theme:'reference'},classList:{toggle(){}}}});vm.runInContext(b.slice(b.indexOf('function animationEvent('),b.indexOf('let wicketAnimationKey='))+b.slice(b.indexOf('function isCompactCard('),b.indexOf('function draw(')),ctx);for(const theme of ['reference','theme2','cpl']){ctx.root.dataset.theme=theme;for(const c of [{title:'WICKET'},{title:'BOUNDARY',rows:[['FOUR']]},{title:'BOUNDARY',rows:[['SIX']]},{title:'FREE HIT'},{title:'HAT-TRICK BALL'},{title:'PENDING'},{title:'OUT'},{title:'NOT OUT'}]){card=c;ctx.syncFrame({inningsStarted:true,scoreVisible:true});assert.equal(frame.hidden,true);card=null;ctx.syncFrame({inningsStarted:true,scoreVisible:true});assert.equal(frame.hidden,false)}card={title:'LAST WICKET'};ctx.syncFrame({inningsStarted:true,scoreVisible:true});assert.equal(frame.hidden,false);card={title:'MATCH SUMMARY'};ctx.syncFrame({inningsStarted:true,scoreVisible:true});assert.equal(frame.hidden,true);card=null;ctx.syncFrame({inningsStarted:true,scoreVisible:false});assert.equal(frame.hidden,true)}});
test('field position has no title and wagon uses a full stadium photograph',()=>{assert.match(b,/if\(kind!=='field-position'&&kind!=='wagon-3d'\)g.append\(el\('h2'/);assert.match(b,/wagon-stadium\.jpg/);assert.match(b,/far=s.runs===6\?1.12:1/);});
test('CPL renders pending outside hidden scoreboard and switches directly to decision',()=>{let card={title:'PENDING',kind:'event'};const frame={hidden:false};const ctx=vm.createContext({currentCard:()=>card,$:()=>frame,replacements:new Set(),sideCards:new Set(),centerEvents:new Set(['PENDING','OUT','NOT OUT']),root:{dataset:{theme:'cpl'},classList:{toggle(){}}}});vm.runInContext(b.slice(b.indexOf('function animationEvent('),b.indexOf('let wicketAnimationKey='))+b.slice(b.indexOf('function separateCard('),b.indexOf('function currentCard('))+b.slice(b.indexOf('function isCompactCard('),b.indexOf('function draw(')),ctx);const score={inningsStarted:true,scoreVisible:true};for(const title of ['PENDING','OUT','NOT OUT']){card={title,kind:'event'};assert.equal(ctx.separateCard(score).title,title);ctx.syncFrame(score);assert.equal(frame.hidden,true)}card=null;ctx.syncFrame(score);assert.equal(frame.hidden,false)});
}
{
const s=fs.readFileSync('public/assets/js/tournament-scoring.js','utf8'),b=fs.readFileSync('public/assets/js/broadcast-view.js','utf8');
test('Each delivery restarts the speed timer, including with AUTO off',()=>{
 const pending=new Map();let next=0,published=0;
 const control={checked:true},readout={dataset:{}};
 const c=vm.createContext({ballSpeed:null,speedRange:[125,125],speedShown:false,ballSpeedTimer:0,wagonEnabled:false,
  $:id=>id==='live-speed'?control:readout,automatic:false,graphic:'',customText:'',displayHidden:false,
  setTimeout(fn,delay){assert.equal(delay,3000);pending.set(++next,fn);return next},
  clearTimeout(id){pending.delete(id)},autoBroadcast(){published++}
 });
 vm.runInContext(s.slice(s.indexOf('const BALL_SPEED_DURATION='),s.indexOf('function fieldPoint(')),c);
 vm.runInContext(s.slice(s.indexOf('function cueDelivery('),s.indexOf('function cueBowler(')),c);
 c.cueDelivery({},{});assert.equal(c.ballSpeed,125);
 c.cueDelivery({},{});assert.deepEqual([...pending.keys()],[2]);
 pending.get(2)();assert.equal(c.ballSpeed,null);assert.equal(c.speedShown,false);assert.equal(published,1);
 c.cueDelivery({},{});assert.equal(c.ballSpeed,125);
 control.checked=false;c.hideDeliverySpeed();c.cueDelivery({},{});
 assert.equal(c.ballSpeed,null);assert.equal(pending.size,0);
});
test('wagon photograph is behind trajectories, player position remains separate',()=>{const svgNode=(tag,a,t)=>({tag,a,t,children:[],append(...n){this.children.push(...n)},setAttribute(k,v){this.a[k]=v}});const ctx=vm.createContext({svgNode});vm.runInContext(b.slice(b.indexOf('function renderFieldGraphic('),b.indexOf('function renderWagon(')),ctx);const wagon=ctx.renderFieldGraphic({kind:'wagon-3d',shots:[{runs:4,angle:0}]});assert.equal(wagon.children[0].tag,'image');assert.equal(wagon.children[1].tag,'path');const field=ctx.renderFieldGraphic({kind:'field-position',positions:[]});assert.equal(field.children.filter(n=>n.tag==='circle').length,0)});
}
}

// Original: video-reference.test.mjs
{
const s=fs.readFileSync('public/assets/js/tournament-scoring.js','utf8');
const b=fs.readFileSync('public/assets/js/broadcast-view.js','utf8');
const ctx=vm.createContext({});vm.runInContext(s.slice(s.indexOf('const speedRanges='),s.indexOf('function fieldShots(')),ctx);
test('six ranges include both endpoints; each delivery can get a different estimate',()=>{for(let n=80;n<140;n+=10){assert.equal(ctx.sampleSpeed([n,n+10],()=>0),n);assert.equal(ctx.sampleSpeed([n,n+10],()=>.9999),n+10)}assert.notEqual(ctx.sampleSpeed([90,100],()=>.1),ctx.sampleSpeed([90,100],()=>.8));});
test('field point accepts arbitrary coordinates inside boundary and rejects outside',()=>{assert.equal(ctx.fieldPoint(.9,.9),null);assert.deepEqual(JSON.parse(JSON.stringify(ctx.fieldPoint(-.4444,.3))),{x:-.444,y:.3});});
test('manual Wagon stays visible until toggled off, even during automatic delivery events',()=>{
 let timers=0;
 const c=vm.createContext({
  graphicTimer:0,graphic:'',graphicToken:0,wagonEnabled:true,airEvents:null,customText:'',
  textScroll:false,displayHidden:false,weatherRefresh:0,eventGraphics:new Set(),
  clearInterval(){},clearTimeout(){},setTimeout(){timers++;return 1;},
  paintGraphicButtons(){},pushGraphic(){}
 });
 const start=s.indexOf('function selectGraphic(');
 vm.runInContext(s.slice(start,s.indexOf('for(const b of document.querySelectorAll',start)),c);
 c.selectGraphic('WAGON');
 assert.equal(c.graphic,'WAGON');
 assert.equal(timers,0);
 const card={kind:'wagon-3d',title:'WAGON'};
 const events={start:1000,cards:[{title:'FOUR ANIMATION'}]};
 const current=vm.runInNewContext(b.slice(b.indexOf('function currentCard('),b.indexOf('let themeTwoPhase='))+';currentCard',{Date:{now:()=>2000}});
 assert.equal(current({card,events}),card);
 c.selectGraphic('WAGON');
 assert.equal(c.graphic,'');
 assert.equal(c.wagonEnabled,true);
});
test('boundary selector has two actions only and saves continuous angle, positions have no player dropdown',()=>{const part=s.slice(s.indexOf('function openFieldGraphic('),s.indexOf('function selectGraphic('));assert.match(part,/angle:Math.atan2\(point.x,-point.y\)/);assert.match(part,/positions.length<11/);assert.doesNotMatch(part,/el\('select'|CLEAR MARKS/);assert.match(part,/actions.append\(btn\('CANCEL'/);});
test('wagon is a full-screen replacement and small field remains separate',()=>{assert.match(b,/c\?\.kind==='wagon-3d'\|\|c\?\.title==='PENDING'/);assert.match(b,/fill:'#dc2028'/);assert.match(b,/Number.isFinite\(s.angle\)/)});
}

// Original: bowler-speed.test.mjs
{
const broadcast=readFileSync(new URL('../public/assets/js/broadcast-view.js',import.meta.url),'utf8');
const theme=readFileSync(new URL('../public/assets/js/theme2.js',import.meta.url),'utf8');
test('speed replaces bowling figures in all three scoreboards and has a chip during boundary or wicket animation',()=>{
 assert.match(readFileSync(new URL('../public/overlay.html',import.meta.url),'utf8'), /id="delivery-speed" hidden/);
 assert.match(broadcast,/\['four','six','wicket'\]\.includes\(event\)/);
 assert.match(broadcast,/if\(!s\.ballSpeed&&\(side\|\|s\.chase\)\)/);
 assert.match(broadcast,/s\.ballSpeed\?s\.ballSpeed\+' KM\/H SIM':s\['live-bowlstat'\]/);
 assert.match(broadcast,/if\(s\.ballSpeed\)txt\(s\.ballSpeed\+' KM\/H SIM'[^;]+;else\{txt\(fig/);
 assert.match(theme,/if\(score\.ballSpeed\)label\(score\.ballSpeed\+' KM\/H SIM'[^;]+;else\{label\(fig/);
});
}
