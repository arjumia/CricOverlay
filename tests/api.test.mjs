import test from 'node:test';import assert from 'node:assert/strict';import {makeHandler} from '../server/core.mjs';
const url='https://example.netlify.app/.netlify/functions/app';
class MemoryStore{constructor(){this.state=null;this.version=0;}async getWithMetadata(){return this.state?{data:structuredClone(this.state),etag:`"${this.version}"`}:null}async setJSON(key,data,opts){if((opts.onlyIfNew&&this.state)||(opts.onlyIfMatch&&opts.onlyIfMatch!==`"${this.version}"`))return {modified:false};this.state=structuredClone(data);this.version++;return {modified:true,etag:`"${this.version}"`}}}
test('Full account, admin, purchase, activation, separate live view, persistence and permission flow',async()=>{
 const store=new MemoryStore(),env={CRIC_ADMIN_EMAIL:'admin@example.test',CRIC_ADMIN_PASSWORD:'Test-Admin-Password-2026'},clock=()=>1700000000;let handler=makeHandler({store,env,clock});
 async function call(action,fields={},cookie='',expected=200){let r=await handler(new Request(url,{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({action,...fields})}),{ip:'test-ip'});const data=await r.json();assert.equal(r.status,expected,`${action}: ${JSON.stringify(data)}`);return {data,cookie:(r.headers.get('set-cookie')||'').split(';')[0]}}
 async function view(id,expected=200){const r=await handler(new Request(`${url}?id=${id}`),{ip:'viewer'});assert.equal(r.status,expected);return r.json()}
 const admin=(await call('login',{role:'admin',email:env.CRIC_ADMIN_EMAIL,password:env.CRIC_ADMIN_PASSWORD})).cookie;assert.ok(admin);
 await call('signup',{name:'Scorer',mobile:'01712345678',email:'user@example.test',password:'Example-Password',terms:true});
 const login=await call('login',{email:'user@example.test',password:'Example-Password',remember:true}),u=login.data.user,user=login.cookie;
 const device2=(await call('login',{email:'user@example.test',password:'Example-Password'})).cookie;
 const saved={id:'cup1',name:'Cup',matches:[{runs:4}]};
 await call('work-save',{changes:[{id:saved.id,version:0,record:saved}]},user);
 const fromOther=(await call('work-pull',{},device2)).data;
 assert.deepEqual(fromOther.records,[saved]);
 await call('work-save',{changes:[{id:saved.id,version:1,record:{...saved,name:'Updated'}}]},device2);
 await call('work-save',{changes:[{id:saved.id,version:1,record:saved}]},user,409);
 assert.equal((await call('work-pull',{},user)).data.records[0].name,'Updated');
 assert.equal(u.mobile,'01712345678');assert.equal((await call('session',{},user)).data.user.id,u.id);await call('admin-list',{},user,403);await call('activate',{theme:'theme1'},user,403);
 assert.deepEqual((await call('catalog')).data.themes.slice(0,2).map(t=>t.id),['theme1','theme2']);
 await call('overlay-access',{id:u.id,theme:'theme2',mode:'extend',days:1},admin);
 const themedChannel=(await call('activate',{theme:'theme2'},user)).data;
 assert.equal((await view(themedChannel.id)).renderer,'theme2');
 await call('overlay-access',{id:u.id,theme:'theme2',mode:'revoke'},admin);
 await call('overlay-access',{id:u.id,mode:'extend',days:1},admin);
 const included=(await call('channels',{},user)).data.channels.theme1;
 assert.equal((await view(included.id)).score,null);
 await call('overlay-access',{id:u.id,mode:'revoke'},admin);
 await view(included.id,403);
 await call('purchase-request',{theme:'theme1',amount:1},user,409);await call('purchase-request',{theme:'theme1',amount:150,reference:'TESTPAY'},user);await call('purchase-request',{theme:'theme1'},user,409);
 const order=(await call('my-purchases',{},user)).data.orders[0];await call('order-decision',{id:order.id,decision:'approved'},user,403);await call('order-decision',{id:order.id,decision:'approved',days:30},admin);assert.ok((await call('channels',{},user)).data.channels.theme1);await call('order-decision',{id:order.id,decision:'approved'},admin,409);
 await call('overlay-access',{id:u.id,mode:'extend',days:1},admin);const channel=(await call('activate',{theme:'theme1'},user)).data;assert.equal((await view(channel.id)).score,null);
 await call('publish',{id:channel.id,theme:'theme1',match:'match1',score:{runs:4},bind:false},user,409);
 await call('publish',{id:channel.id,theme:'theme1',match:'match1',score:{runs:4},bind:true},user);assert.equal((await view(channel.id)).score.runs,4);
 await call('publish',{id:channel.id,theme:'theme1',match:'match1',score:{runs:7},bind:false},user);assert.equal((await view(channel.id)).revision,4);
 handler=makeHandler({store,env,clock});assert.equal((await view(channel.id)).score.runs,7);assert.equal((await call('channels',{},user)).data.channels.theme1.id,channel.id);
 await call('tournament-summary',{rows:[{id:'t1',name:'Local Cricket',location:'Dhaka',teams:4,matches:1}]},user);assert.equal((await call('admin-list',{},admin)).data.tournaments[u.id].rows[0].name,'Local Cricket');
 await call('support-create',{subject:'A question',message:'Hello'},user);const ticket=(await call('support-list',{},user)).data.tickets[0];await call('support-update',{id:ticket.id,reply:'Hello back',closed:true},admin);assert.equal((await call('support-list',{},user)).data.tickets[0].status,'closed');
 await call('save-video',{title:'Cricket',url:'https://example.test/movie.mp4',poster:'',published:true},admin);assert.equal((await call('public-content')).data.videos.length,1);
 await call('save-theme',{theme:{name:'Test',image:'https://example.test/preview.png',price:0,description:'',features:[],tags:[],published:true}},admin);
 const second=(await call('catalog')).data.themes.find(t=>t.name==='Test');
 await call('activate',{theme:second.id},user,403);
 await call('overlay-access',{id:u.id,theme:second.id,mode:'extend',days:3},admin);
 const other=(await call('channels',{},user)).data.channels[second.id];
 await call('overlay-access',{id:u.id,theme:'theme1',mode:'revoke'},admin);
 assert.equal((await view(other.id)).score,null);
 await view(channel.id,403);
 await call('overlay-access',{id:u.id,theme:second.id,mode:'revoke'},admin);
 await call('overlay-access',{id:u.id,mode:'revoke'},admin);await view(channel.id,403);await call('overlay-access',{id:u.id,mode:'extend',days:2},admin);assert.equal((await view(channel.id)).score,null);
 await call('overlay-access',{id:u.id,mode:'revoke'},admin);
 assert.deepEqual((await call('channels',{},user)).data.channels,{});
 assert.equal((await call('session',{},user)).data.user.id,u.id);
 await call('login',{email:u.email,password:'Example-Password'});

 await call('admin-password',{current:env.CRIC_ADMIN_PASSWORD,password:'New-Admin-Password-2026'},admin);await call('admin-list',{},admin,403);const newAdmin=(await call('login',{role:'admin',email:env.CRIC_ADMIN_EMAIL,password:'New-Admin-Password-2026'})).cookie;await call('admin-list',{},newAdmin);
});
test('Concurrent duplicate signup, reserved identity, invalid action and cross-site request',async()=>{
 const store=new MemoryStore(),handler=makeHandler({store,env:{CRIC_ADMIN_EMAIL:'admin@example.test',CRIC_ADMIN_PASSWORD:'Long-Test-Password'}});
 const request=(action,fields,headers={})=>handler(new Request(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({action,...fields})}),{ip:'test'});
 const fields={email:'user@example.test',name:'Scorer',password:'Long-Test-Password',terms:true};const res=await Promise.all([request('signup',fields),request('signup',fields)]);assert.deepEqual(res.map(r=>r.status).sort(),[200,409]);assert.equal(Object.keys(store.state.users).length,1);
 assert.equal((await request('signup',{...fields,email:'admin@example.test'})).status,409);assert.equal((await request('admin-list',{})).status,403);assert.equal((await request('catalog',{}, {'sec-fetch-site':'cross-site'})).status,403);
 for(let i=0;i<12;i++)assert.equal((await request('login',{email:'bad@example.test',password:'Bad-Password'})).status,401);assert.equal((await request('login',{email:'bad@example.test',password:'Bad-Password'})).status,429);
});

test('Scorer can register and sign in before administrator setup', async () => {
 const handler = makeHandler({store: new MemoryStore(), env: {}});
 const credentials = {email: 'scorer@example.test', password: 'Example-Password'};
 async function post(action, fields) {
  return handler(new Request(url, {method: 'POST', headers: {'Content-Type': 'application/json'},
   body: JSON.stringify({action, ...credentials, ...fields})}), {ip: 'test-ip'});
 }
 assert.equal((await post('signup', {name: 'Scorer', terms: true})).status, 200);
 const response = await post('login', {});
 assert.equal(response.status, 200);
 assert.equal((await response.json()).user.role, 'user');
 assert.ok((await post('login', {role: 'admin'})).status >= 400);
});
