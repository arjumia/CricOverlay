import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('public/assets/js/tournament-scoring.js','utf8');
const broadcast=fs.readFileSync('public/assets/js/broadcast-view.js','utf8');
const ctx=vm.createContext({});vm.runInContext(src.slice(src.indexOf('function fieldShots('),src.indexOf('function openFieldGraphic(')),ctx);
test('boundary picker accepts recorded batter boundaries and excludes extras',()=>{const sc={deliveryHistory:[{label:'4'},{label:'6LB',boundary:0},{label:'Nb+6',boundary:6,batter:'A'},{label:'4B'},{label:'1'}]};assert.deepEqual(JSON.parse(JSON.stringify(ctx.boundaryOptions(sc))),[{index:0,runs:4,batter:''},{index:2,runs:6,batter:'A'}]);});
test('wagon shots outside current delivery history are excluded',()=>{assert.equal(ctx.fieldShots({deliveryHistory:[{}],wagonShots:[{index:0},{index:1}]}).length,1)});
test('field graphics use distinct ground and airborne trajectories without replacing score',()=>{assert.match(broadcast,/s\.runs===6\?`M\$\{cx\} \$\{cy\} Q/);assert.match(broadcast,/`M\$\{cx\} \$\{cy\} L/);const set=broadcast.match(/const replacements=new Set\(\[(.*?)\]\)/s)[1];assert.doesNotMatch(set,/WAGON|PLAYER POSITION/);});

test('Wagon checkbox enables direct graphic display and turning it off clears the graphic', () => {
 const wagon = {textContent:'WAGON', dataset:{}, setAttribute(){}};
 const check = {checked:false};
 let published = [];
 const controls = vm.createContext({
  $:()=>check, document:{querySelectorAll:()=>[wagon]},
  supportedGraphics:new Set(['WAGON']), aliases:{},
  liveData:{scoring:{started:true}}, wagonEnabled:false, pendingWagonIndex:null,
  graphic:'', graphicToken:0, graphicTimer:0, displayHidden:false, airEvents:null,
  customText:'', textScroll:false, eventGraphics:new Set(), preInningsGraphics:new Set(), weatherRefresh:0,
  clearInterval(){}, clearTimeout(){}, setTimeout(){return 1;},
  paintGraphicButtons(){}, pushGraphic(){published.push(controls.graphic);},
  openFieldGraphic(){assert.fail('The Wagon button must display directly');}
 });
 const section = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
 vm.runInContext(section('function graphicAllowed(', 'const supportedGraphics='), controls);
 vm.runInContext(section('function selectGraphic(', "for(const b of document.querySelectorAll('#live-graphics button'))"), controls);
 vm.runInContext(section("$('live-wagon').onchange=", 'async function uploadBroadcast('), controls);
 controls.refreshGraphicAvailability();
 assert.equal(wagon.disabled, true);
 wagon.onclick();
 assert.deepEqual(published, []);
 check.checked = true;
 check.onchange();
 assert.equal(wagon.disabled, false);
 wagon.onclick();
 assert.deepEqual(published, ['WAGON']);
 check.checked = false;
 check.onchange();
 assert.equal(wagon.disabled, true);
 assert.deepEqual(published, ['WAGON', '']);
});

test('Wagon Save records a shot direction without putting Wagon on air and supports retry', () => {
 const node = (className, textContent) => ({
  className, textContent, children:[], style:{},
  append(...children){this.children.push(...children);},
  replaceChildren(){this.children=[];},
  getBoundingClientRect(){return {left:0, top:0, width:200, height:200};}
 });
 const dialog = {
  ...node(), dataset:{}, open:false,
  showModal(){this.open=true;}, close(){this.open=false;}
 };
 const sc = {deliveryHistory:[{label:'6', boundary:6, batter:'A'}]};
 let saveWorks = false, published = 0;
 const controls = vm.createContext({
  liveData:{scoring:sc}, liveDialog:dialog, structuredClone,
  el:(_, className, text) => node(className,text),
  btn:(text,className,onclick) => ({...node(className,text),onclick}),
  liveSave:()=>saveWorks, pushGraphic(){published++;},
  graphic:'', customText:'', textScroll:false, displayHidden:false
 });
 vm.runInContext(src.slice(src.indexOf('function fieldPoint('), src.indexOf('function selectGraphic(')),controls);
 controls.openFieldGraphic('WAGON',0);
 const [, body] = dialog.children;
 const [, field, error, actions] = body.children;
 assert.deepEqual(actions.children.map(button=>button.textContent), ['CANCEL','SAVE']);
 const [cancel,save]=actions.children;
 assert.equal(save.disabled,true);
 field.onclick({clientX:100,clientY:100});
 assert.equal(save.disabled,true);
 field.onclick({clientX:150,clientY:100});
 assert.equal(save.disabled,false);
 assert.equal(field.children.at(-1).hidden,false);
 assert.equal(dialog.open,true);
 assert.equal(sc.wagonShots,undefined);
 cancel.onclick();
 assert.equal(dialog.open,false);
 assert.equal(sc.wagonShots,undefined);

 controls.openFieldGraphic('WAGON',0);
 const [, newBody]=dialog.children;
 const [, newField, newError, newActions]=newBody.children;
 const retry=newActions.children[1];
 newField.onclick({clientX:150,clientY:100});
 retry.onclick();
 assert.equal(dialog.open,true);
 assert.equal(sc.wagonShots,undefined);
 assert.equal(newError.textContent,'Unable to save.');
 saveWorks = true;
 retry.onclick();
 assert.equal(dialog.open,false);
 assert.equal(sc.wagonShots[0].runs,6);
 assert.equal(sc.wagonShots[0].angle,Math.PI/2);
 assert.equal(controls.graphic,'');
 assert.equal(published,0);
});
