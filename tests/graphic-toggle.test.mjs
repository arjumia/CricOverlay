import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/assets/js/tournament-scoring.js',import.meta.url),'utf8');
const select=source.slice(source.indexOf('function selectGraphic('),source.indexOf('for(const b of document.querySelectorAll',source.indexOf('function selectGraphic(')));
function setup(){const c=vm.createContext({customText:'',textScroll:false,graphic:'',graphicToken:0,graphicTimer:0,airEvents:null,displayHidden:false,scoreVisible:true,wagonEnabled:false,manualFields:{WEATHER:[]},replacementGraphics:new Set(['PARTNERSHIP','LAST WICKET','TARGET','NEED RUN']),eventGraphics:new Set(['OUT','PENDING']),weatherRefresh:0,clearInterval(){},clearTimeout(){},setTimeout(fn,ms){c.timer=fn;c.ms=ms;return 1},$(){return {checked:false}},paintGraphicButtons(){},pushGraphic(){},openManualGraphic(){c.dialog=true}});vm.runInContext(select,c);return c}
test('Partnership stays on until second click, restoring score',()=>{const c=setup();c.selectGraphic('PARTNERSHIP');assert.equal(c.graphic,'PARTNERSHIP');assert.equal(c.timer,undefined);c.selectGraphic('PARTNERSHIP');assert.equal(c.graphic,'');assert.equal(c.scoreVisible,true)});
test('Replacement switch and SCORE return',()=>{const c=setup();c.selectGraphic('LAST WICKET');c.selectGraphic('TARGET');assert.equal(c.graphic,'TARGET');c.selectGraphic('SCORE');assert.equal(c.graphic,'');assert.equal(c.scoreVisible,true)});
test('OUT is timed, PENDING is persistent',()=>{const c=setup();c.selectGraphic('OUT');assert.equal(c.ms,6000);c.timer();assert.equal(c.graphic,'');const d=setup();d.selectGraphic('PENDING');assert.equal(d.timer,undefined);d.selectGraphic('PENDING');assert.equal(d.graphic,'')});

test("SCORE exits news and restores scoreboard",()=>{const c=setup();c.customText="NEWS";c.textScroll=true;c.selectGraphic("SCORE");assert.equal(c.customText,"");assert.equal(c.textScroll,false);assert.equal(c.scoreVisible,true)});
