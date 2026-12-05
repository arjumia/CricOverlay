import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const css=fs.readFileSync('public/assets/css/broadcast.css','utf8'),js=fs.readFileSync('public/assets/js/broadcast-view.js','utf8'),styles=fs.readFileSync('public/assets/css/styles.css','utf8');
test('programme fills actual viewport and all score strips reach both edges and bottom',()=>{assert.match(css,/#broadcast-output\{inset:0;width:100%;height:100%;transform:none\}/);assert.match(css,/bottom:0;left:0;right:0;width:100%;height:10%/);assert.doesNotMatch(css,/177\.77778vh/)});
test('reference canvas discards empty delivery slots',()=>assert.match(js,/s\.deliveries\.filter\(v=>String\(v\?\?''\)\.trim\(\)\)\.slice\(-8\)/));
test('scoring dialogs have symmetric viewport safe margins',()=>assert.match(styles,/#live-match-dialog\{position:fixed;inset:0;margin:auto;max-height:calc\(100dvh - 32px\)/));
