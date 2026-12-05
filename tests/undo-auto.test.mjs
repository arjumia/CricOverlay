import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/assets/js/tournament-scoring.js',import.meta.url),'utf8');
const undo=source.slice(source.indexOf('function undoLiveAction(){'),source.indexOf('let airEvents=null,'));
function setup(sc,save=true){const c=vm.createContext({liveData:{scoring:sc},livePendingWicketDraft:null,airEvents:{start:1},liveSave:()=>save,clearBall(){},liveSetup(){},liveDraw(){},liveMsg(v){c.msg=v},queueMicrotask(){},openPendingPlayer(){},cancelPendingWicket(){c.livePendingWicketDraft=null}});vm.runInContext(undo,c);return c;}
test('undo restores score and player, clears automatic event and preserves earlier history',()=>{const c=setup({runs:10,striker:'B',history:[{runs:0},{runs:4,striker:'A'}]});c.undoLiveAction();assert.equal(c.liveData.scoring.runs,4);assert.equal(c.liveData.scoring.striker,'A');assert.equal(c.liveData.scoring.history.length,1);assert.equal(c.airEvents,null)});
test('empty undo stays safe and failed save restores state',()=>{const c=setup({runs:0,history:[]});c.undoLiveAction();assert.match(c.msg,/No action/);const d=setup({runs:4,history:[{runs:0}]},false);d.undoLiveAction();assert.equal(d.liveData.scoring.runs,4);assert.equal(d.liveData.scoring.history.length,1);assert.equal(d.airEvents.start,1)});
test('undo is enabled and manual swap snapshots state',()=>{assert.match(source,/controls\[2\]\.disabled=false/);assert.match(source,/snapshot\(sc\);\[sc.striker,sc.nonStriker\]=/)});
test('auto cue respects switch and no-ball triggers free hit once',()=>{const cards=vm.runInNewContext(readFileSync(new URL('../public/assets/js/delivery-cards.js',import.meta.url),'utf8')+';deliveryCards');const a={deliveryHistory:[]},b={deliveryHistory:[{label:'Nb'}]};assert.equal(cards(a,b).map(x=>x.title).join(','),'DELIVERY,FREE HIT');assert.equal(cards(b,b).length,0);assert.match(source,/if\(!automatic\|\|\(graphic&&graphic!=='WAGON'&&!scoreboardInfoLabels\.has\(graphic\)\)\|\|customText\|\|displayHidden\)return/)});
