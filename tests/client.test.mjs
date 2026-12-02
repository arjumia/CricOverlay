import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {makeHandler} from '../server/core.mjs';
const source=readFileSync(new URL('../public/assets/js/api-client.js',import.meta.url),'utf8');
function client(fetch){const sandbox={window:{},fetch};vm.runInNewContext(source,sandbox);return sandbox.window.CricAPI;}
test('Direct Netlify endpoint and successful signup response',async()=>{
 let called;const c=client(async(url,opts)=>{called=url;assert.equal(opts.credentials,'same-origin');assert.equal(JSON.parse(opts.body).action,'signup');return Response.json({message:'Account created successfully.'})});
 assert.equal((await c.call('signup')).message,'Account created successfully.');assert.equal(called,'/.netlify/functions/app');
});
test('HTML errors, malformed JSON, network failure and real API errors are understandable',async()=>{
 for(const status of [200,404,502])await assert.rejects(client(async()=>new Response('<!DOCTYPE html>',{status,headers:{'content-type':'text/html'}})).call('signup'),/API unavailable/);
 await assert.rejects(client(async()=>new Response('{broken',{headers:{'content-type':'application/json'}})).call('signup'),/invalid JSON/);
 await assert.rejects(client(async()=>{throw new Error('offline')}).call('signup'),/Cannot reach/);
 await assert.rejects(client(async()=>Response.json({error:'Email already registered.'},{status:409})).call('signup'),/Email already registered/);
});
test('Health check identifies missing admin configuration and storage failure',async()=>{
 const req=new Request('https://example.netlify.app/.netlify/functions/app?health=1');
 const store={async getWithMetadata(){return null}};
 let r=await makeHandler({store,env:{CRIC_ADMIN_EMAIL:'admin@example.test'}})(req);assert.equal(r.status,200);assert.equal((await r.json()).ok,true);
 r=await makeHandler({store,env:{}})(req);assert.equal(r.status,503);assert.equal((await r.json()).adminConfigured,false);
 r=await makeHandler({store:{async getWithMetadata(){throw Error('offline')}},env:{}})(req);assert.equal(r.status,500);assert.equal((await r.json()).error,'Server storage error. Please retry.');
});
