import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
const hex=n=>randomBytes(n).toString('hex'), hash=s=>createHash('sha256').update(s).digest('hex'), now=()=>Math.floor(Date.now()/1000);
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const vals=o=>Object.values(o||{}), get=(o,k)=>typeof k==='string'&&Object.hasOwn(o||{},k)?o[k]:undefined;
const txt=(v='',n=300)=>{if(typeof v!=='string'||Buffer.byteLength(v)>n)fail(400,'Invalid text field.');return v.trim()};
const validId=(s,n)=>typeof s==='string'&&new RegExp(`^[a-f0-9]{${n}}$`).test(s);
const emailOf=v=>{const s=txt(v,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))fail(400,'Enter a valid email.');return s};
const password=v=>{if(typeof v!=='string'||Buffer.byteLength(v)<8||Buffer.byteLength(v)>72)fail(400,'Password must be 8–72 bytes.');return v};
const makeHash=p=>{const salt=hex(16);return `${salt}:${scryptSync(p,salt,64).toString('hex')}`};
function checkHash(p,h){if(typeof p!=='string'||Buffer.byteLength(p)>72||typeof h!=='string')return false;const [salt,digest]=h.split(':');if(!validId(salt,32)||!validId(digest,128))return false;return timingSafeEqual(scryptSync(p,salt,64),Buffer.from(digest,'hex'))}
const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'));
const publicUser=u=>({id:u.id,name:u.name,email:u.email,mobile:u.mobile||'',role:u.role,active:u.active,theme_expiry:u.theme_expiry||{},overlay_until:u.overlay_until||0});
const initial=()=>({users:{},sessions:{},themes:{theme1:{id:'theme1',name:'Theme 1',price:150,image:'assets/images/reference-original.png',description:'Red and purple lower-third cricket scoreboard with animated match graphics.',features:['Live scoreboard','Animated graphics cards','Player profiles','Broadcast overlay link'],tags:['Cricket','16:9'],published:true,renderer:'reference'}},grants:{},channels:{},scores:{},orders:{},videos:{},web:{},tickets:{},tournaments:{},limits:{}});
const allowed=(u,t)=>u?.active&&(u.overlay_until||0)>t;
const grant=(db,uid,tid)=>get(get(db.grants,uid),tid)===true;
function expiry(db,u,t){
 if(!u||!t)return 0;
 if(u.theme_expiry)return get(u.theme_expiry,t.id)||0;
 return (t.id==='theme1'||t.price===0||grant(db,u.id,t.id)) ? u.overlay_until||0 : 0;
}
const themeAllowed=(db,u,t,time)=>u?.active&&t?.published&&expiry(db,u,t)>time;
function themeClean(x){if(!obj(x))fail(400,'Invalid theme.');const name=txt(x.name,200),image=txt(x.image,2000000),price=x.price;if(!name||typeof price!=='number'||!Number.isFinite(price)||price<0||price>1000000)fail(400,'Invalid theme name or price.');if(image&&image!=='assets/images/theme2-preview.webp'&&image!=='assets/images/cpl-preview.png'&&image!=='assets/images/reference-original.png'&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)&&!/^https:\/\/[^\s]+$/.test(image))fail(400,'Upload valid preview image or HTTPS URL.');const list=a=>{if(!Array.isArray(a)||a.length>30)fail(400,'Invalid list.');return a.map(v=>txt(v,300))};return {name,image,price,description:txt(x.description,5000),features:list(x.features||[]),tags:list(x.tags||[]),published:!!x.published,renderer:'reference'}}
const goodUrl=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}};
const cleanInt=(x,max)=>Math.max(0,Math.min(max,Math.trunc(Number(x)||0)));
function response(status,data,cookie){const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};if(cookie)headers['Set-Cookie']=cookie;return new Response(JSON.stringify(data),{status,headers})}
const deviceSessionSeconds=365*86400;
const cookie=(token,maxAge,secure,name)=>`${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure?'; Secure':''}`;
function readToken(req,name){const value=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);return /^[a-f0-9]{64}$/.test(value||'')?value:''}

// Single site-wide document. Conditional writes prevent lost updates across concurrent function invocations.
export function makeHandler({store,env=process.env,clock=now,local=false}){return async function handle(req,context={}){try{
 const url=new URL(req.url), time=clock(), secure=!local||url.protocol==='https:';
 if(req.method==='GET'){
  if(url.searchParams.get('health')==='1'){
   await store.getWithMetadata('state',{type:'json',consistency:'strong'});
   const adminConfigured=Boolean(String(env.CRIC_ADMIN_EMAIL||'').trim());
   return response(adminConfigured?200:503,{ok:adminConfigured,service:'CricOverlay API',storage:'reachable',adminConfigured,...(!adminConfigured?{error:'Set CRIC_ADMIN_EMAIL in Netlify Functions environment variables.'}:{})});
  }
  const id=url.searchParams.get('id');if(!validId(id,32))fail(400,'Invalid link.');
  const record=await store.getWithMetadata('state',{type:'json',consistency:'strong'}),db=record?.data;
  const r=get(db?.scores,id);if(!r)fail(404,'Link not found.');const u=get(db.users,r.owner),t=get(db.themes,r.theme),c=get(get(db.channels,r.owner),r.theme);
  if(!themeAllowed(db,u,t,time)||c?.id!==id)fail(403,'Overlay access unavailable.');
  return response(200,{score:r.score,revision:r.revision,renderer:t.id==='theme2'?'theme2':t.id==='cpl2026'?'cpl':'reference',expires:expiry(db,u,t)});
 }
 if(req.method!=='POST')fail(405,'POST required.');
 if(req.headers.get('sec-fetch-site')==='cross-site')fail(403,'Cross-site request rejected.');
 if(!(req.headers.get('content-type')||'').toLowerCase().startsWith('application/json'))fail(415,'JSON required.');
 const raw=await req.text();if(Buffer.byteLength(raw)>3000000)fail(413,'Request too large.');let d;try{d=JSON.parse(raw)}catch{fail(400,'Invalid JSON.')}if(!obj(d))fail(400,'Invalid request.');
 const a=d.action,adminScope=d.sessionScope==='admin'||d.role==='admin'||(!d.sessionScope&&readToken(req,'CRICADMIN')&&!readToken(req,'CRICUSER')),cookieName=adminScope?'CRICADMIN':'CRICUSER',token=readToken(req,cookieName)||readToken(req,'CRICSESSION'),tokenKey=token?hash(token):'',ip=String(context.ip||'unknown');
 for(let attempt=0;attempt<8;attempt++){
  const record=await store.getWithMetadata('state',{type:'json',consistency:'strong'}),db=record?.data||initial();
  let dirty=false,result={},setCookie,status=200;
  const mark=()=>{dirty=true};
  for(const scorer of vals(db.users)){
   if(scorer.role==='user' && !scorer.theme_expiry){
    scorer.theme_expiry=Object.fromEntries(vals(db.themes).filter(t=>scorer.active&&expiry(db,scorer,t)>0).map(t=>[t.id,scorer.overlay_until]));
    mark();
   }
   if(scorer.role==='user' && scorer.active===false){
    scorer.active=true;
    scorer.overlay_until=0;
    mark();
   }
  }
  if(!db.themes.theme2){
   db.themes.theme2={id:'theme2',name:'Theme 2',description:'Blue and red cricket scorebar with a central target panel',price:150,image:'assets/images/theme2-preview.webp',published:true,features:['Live score','Target and overs','Recent deliveries'],tags:['Cricket','16:9'],renderer:'theme2'};
   mark();
  }
  if(!db.themes.cpl2026){
   db.themes.cpl2026={id:'cpl2026',name:'CPL 2026',description:'Cyan and gold live cricket graphics',price:150,image:'assets/images/cpl-preview.png',published:true,features:['Score ribbon','Player profiles','Milestone cards'],tags:['Cricket','16:9'],renderer:'cpl'};
   mark();
  }
  if(!db.iplPreviewReviewed){for(const t of vals(db.themes))if(/\bipl[\s_-]*2025\b/i.test(t.name+' '+(t.image||'').slice(0,300)))t.image='';db.iplPreviewReviewed=true;mark()}
  const session=get(db.sessions,tokenKey),current=get(db.users,session?.uid),logged=current?.active&&session.expires>time&&(current.epoch||0)===session.epoch?current:null;
  if(logged && a!=='logout' && a!=='login' && a!=='admin-password' && session.expires-time<deviceSessionSeconds-86400){
   session.expires=time+deviceSessionSeconds;
   const name=readToken(req,cookieName)?cookieName:'CRICSESSION';
   setCookie=cookie(token,deviceSessionSeconds,secure,name);mark();
  }
  function auth(role='user'){if(!logged||logged.role!==role)fail(403,`Please sign in with an active ${role} account.`);return logged}
  function user(id){const u=get(db.users,id);if(!u||u.role!=='user')fail(404,'User not found.');return u}
  function ensureChannel(u,t){
   const existing=get(get(db.channels,u.id),t.id);
   if(existing)return existing;
   const id=hex(16),channel={id,theme:{id:t.id,name:t.name},match:null};
   (db.channels[u.id]??={})[t.id]=channel;
   db.scores[id]={owner:u.id,theme:t.id,score:null,revision:0,match:null};
   mark();
   return channel;
  }
  function dropSessions(uid){for(const [key,s] of Object.entries(db.sessions))if(s.uid===uid)delete db.sessions[key]}
  function issue(u){if(tokenKey&&db.sessions[tokenKey]?.uid===u.id)delete db.sessions[tokenKey];for(const [key,s] of Object.entries(db.sessions))if(s.expires<=time)delete db.sessions[key];const value=hex(32),ttl=deviceSessionSeconds;db.sessions[hash(value)]={uid:u.id,epoch:u.epoch||0,expires:time+ttl};setCookie=cookie(value,ttl,secure,cookieName);mark()}
  function limit(key,max,seconds){for(const [k,v] of Object.entries(db.limits))if(v.until<=time)delete db.limits[k];const r=get(db.limits,key)||{count:0,until:time+seconds};if(r.count>=max)fail(429,'Too many attempts. Try again later.');r.count++;db.limits[key]=r;mark()}
  const theme=tid=>get(db.themes,tid);
  const adminEmail=String(env.CRIC_ADMIN_EMAIL||'').trim().toLowerCase();
  switch(a){
   case 'work-pull':case 'work-save':{
    const u=auth(),work=db.work?.[u.id]||{revision:0,records:[],versions:{}};
    if(a==='work-pull'){result=d.revision===work.revision?{revision:work.revision}:work;break}
    if(!Array.isArray(d.changes)||!d.changes.length)fail(400,'Missing changes.');
    for(const change of d.changes){
     const id=change?.id;
     if(typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,100}$/.test(id)||id in Object.prototype)fail(400,'Invalid tournament.');
     if((work.versions[id]||0)!==change.version)fail(409,'Tournament changed on another device.');
     if(change.record!==null&&(!obj(change.record)||change.record.id!==id))fail(400,'Invalid tournament data.');
     const i=work.records.findIndex(t=>t.id===id);
     if(change.record===null){if(i>=0)work.records.splice(i,1)}
     else if(i>=0)work.records[i]=change.record;else work.records.push(change.record);
     work.versions[id]=(work.versions[id]||0)+1;
    }
    work.revision++;(db.work??={})[u.id]=work;mark();result=work;break
   }
   case 'session':result={user:logged?publicUser(logged):null,setup:false};break;
   case 'signup':{if(d.terms!==true)fail(400,'Please accept the Terms of Service and Privacy Policy.');const email=emailOf(d.email),name=txt(d.name,150),pw=password(d.password);const mobile=txt(d.mobile||'',24).replace(/[ ()-]/g,'');if(d.mobile!==undefined&&!/^\+?[0-9]{7,15}$/.test(mobile))fail(400,'Enter a valid mobile number.');if(!name)fail(400,'Name required.');limit('signup:'+hash(ip),15,3600);if(email===adminEmail||vals(db.users).some(u=>u.email===email)){status=409;result={error:'Email already registered or reserved.'};break}const id=hex(16);db.users[id]={id,name,email,mobile,password:makeHash(pw),role:'user',active:true,epoch:0,overlay_until:0};mark();result={user:null,message:'Account created successfully. Sign in with your email and password.'};break}
   case 'login':{const email=emailOf(d.email),pw=d.password,role=d.role==='admin'?'admin':'user';limit('login-ip:'+hash(ip),60,900);limit('login-email:'+hash(email),12,900);let u=vals(db.users).find(v=>v.email===email&&v.role===role);
    if(!u&&role==='admin'&&!vals(db.users).some(v=>v.role==='admin')&&email===adminEmail&&adminEmail&&typeof env.CRIC_ADMIN_PASSWORD==='string'&&env.CRIC_ADMIN_PASSWORD.length>=12&&safeEqual(pw,env.CRIC_ADMIN_PASSWORD)){if(vals(db.users).some(v=>v.email===email))fail(409,'Initial admin email is already registered.');password(pw);const id=hex(16);u={id,name:'Administrator',email,password:makeHash(pw),role:'admin',active:true,epoch:0};db.users[id]=u;mark()}
    if(!u||!checkHash(pw,u.password)){status=401;result={error:'Invalid email or password.'};break}if(!u.active){status=403;result={error:'This account is disabled.'};break}delete db.limits['login-email:'+hash(email)];issue(u);result={user:publicUser(u)};break}
   case 'logout':if(tokenKey&&get(db.sessions,tokenKey)){delete db.sessions[tokenKey];mark()}setCookie=cookie('',0,secure,readToken(req,cookieName)?cookieName:'CRICSESSION');break;
   case 'catalog':result={themes:[db.themes.theme1,db.themes.theme2,...vals(db.themes).filter(t=>!['theme1','theme2'].includes(t.id))].filter(t=>t?.published)};break;
   case 'admin-list':{const u=auth('admin');result={themes:vals(db.themes),users:vals(db.users).filter(u=>u.role==='user').map(publicUser),grants:db.grants,orders:vals(db.orders),videos:vals(db.videos),web:db.web,tickets:vals(db.tickets),tournaments:db.tournaments,channels:db.channels,admin:publicUser(u)};break}
   case 'remove-theme-image':{auth('admin');const t=theme(d.id);if(!t)fail(404,'Theme not found.');t.image='';mark();break}
   case 'save-theme':{auth('admin');const t=themeClean(d.theme);let id=d.theme.id||'';if(id&&!theme(id))fail(404,'Theme not found.');id=id||hex(12);db.themes[id]={...t,id};mark();break}
   case 'overlay-access':{auth('admin');const u=user(d.id),t=theme(d.theme??'theme1');
    if(!t)fail(404,'Theme not found.');
    const old=expiry(db,u,t);
    if(d.mode==='revoke')delete u.theme_expiry[t.id];
    else if(d.mode==='extend'){
     if(!t.published)fail(409,'Publish this theme first.');
     if(!Number.isInteger(d.days)||d.days<1||d.days>3650)fail(400,'Enter 1–3650 whole days.');
     const c=ensureChannel(u,t),score=get(db.scores,c.id);
     if(old<=time&&score){score.score=null;score.match=null;score.revision++;c.match=null;delete c.updated}
     u.theme_expiry[t.id]=Math.max(time,old)+d.days*86400;
    }else fail(400,'Invalid access action.');
    u.overlay_until=Math.max(0,...Object.values(u.theme_expiry));
    mark();result={overlay_until:u.overlay_until,theme_expiry:u.theme_expiry};break}
   case 'reset-link':{
    auth('admin');const u=user(d.id),t=theme(d.theme),old=get(get(db.channels,u.id),t?.id);
    if(!old)fail(404,'No link to reset.');
    const score=db.scores[old.id];delete db.scores[old.id];old.id=hex(16);db.scores[old.id]=score;mark();break
   }
   case 'delete-user':{
    auth('admin');const u=user(d.id);dropSessions(u.id);if(db.work)delete db.work[u.id];
    for(const c of vals(get(db.channels,u.id)))delete db.scores[c.id];
    for(const table of [db.orders,db.tickets])for(const [id,item] of Object.entries(table))if(item.uid===u.id)delete table[id];
    for(const table of [db.users,db.channels,db.grants,db.tournaments])delete table[u.id];
    mark();break
   }
   case 'grant':{auth('admin');const u=user(d.id),t=theme(d.theme);if(!t)fail(404,'Theme not found.');if(!grant(db,u.id,t.id)){if(!u.active)fail(409,'Activate the user first.');if(vals(db.orders).some(o=>o.uid===u.id&&o.theme===t.id&&o.status==='pending'))fail(409,'Approve existing request from Purchase Requests.');const id=hex(12);db.orders[id]={id,uid:u.id,theme:t.id,amount:0,reference:txt(d.reference,300),status:'approved',created:time,decided:time,complimentary:true};(db.grants[u.id]??={})[t.id]=true;mark()}break}
   case 'channels':{const u=auth();const enabled=allowed(u,time);
    for(const id of Object.keys(u.theme_expiry||{}))if(themeAllowed(db,u,theme(id),time))ensureChannel(u,theme(id));
    const channels=enabled?Object.fromEntries(Object.entries(get(db.channels,u.id)||{}).filter(([id])=>themeAllowed(db,u,theme(id),time))):{};
    result={channels,theme_expiry:u.theme_expiry,grants:Object.keys(get(db.grants,u.id)||{}).filter(k=>grant(db,u.id,k)),overlay_until:u.overlay_until||0,server_time:time};break}
   case 'activate':{const u=auth(),t=theme(d.theme);if(!allowed(u,time))fail(403,'Overlay access is inactive or expired. Contact admin.');if(!t?.published)fail(404,'Theme unavailable.');if(!themeAllowed(db,u,t,time))fail(403,'Ask admin to activate this theme.');result=ensureChannel(u,t);break}
   case 'publish':{const u=auth(),t=theme(d.theme);if(!themeAllowed(db,u,t,time))fail(403,'Theme access unavailable.');const c=get(get(db.channels,u.id),t.id),r=get(db.scores,c?.id),match=txt(d.match,300);if(!c||c.id!==d.id||r?.owner!==u.id)fail(403,'Invalid channel.');if(!match||!obj(d.score)||Buffer.byteLength(JSON.stringify(d.score))>100000)fail(400,'Invalid score.');if(d.bind!==true&&c.match!==match)fail(409,'The active broadcast match changed.');const targets=d.allActive===true?Object.keys(u.theme_expiry||{}).map(id=>theme(id)).filter(other=>other&&themeAllowed(db,u,other,time)).map(other=>ensureChannel(u,other)):[c];
    for(const channel of targets){const output=db.scores[channel.id];output.score=d.score;output.match=match;output.revision++;channel.match=match;channel.updated=time}mark();result={revision:r.revision};break}
   case 'my-purchases':{const u=auth();result={orders:vals(db.orders).filter(o=>o.uid===u.id)};break}
   case 'purchase-request':{const u=auth(),t=theme(d.theme);if(!t?.published||t.price<=0)fail(400,'Paid theme unavailable.');if(d.amount!==undefined&&Number(d.amount)!==t.price)fail(409,'Theme price changed.');if(grant(db,u.id,t.id))fail(409,'Theme already granted.');if(vals(db.orders).some(o=>o.uid===u.id&&o.theme===t.id&&o.status==='pending'))fail(409,'A purchase request is already pending.');const id=hex(12);db.orders[id]={id,uid:u.id,theme:t.id,amount:t.price,reference:txt(d.reference,300),status:'pending',created:time};mark();result={message:'Request submitted. Contact admin to arrange payment.'};break}
   case 'order-decision':{auth('admin');const o=get(db.orders,d.id);if(!o||o.status!=='pending')fail(409,'Request is no longer pending.');if(!['approved','rejected'].includes(d.decision))fail(400,'Invalid decision.');if(d.decision==='approved'){if(!get(db.users,o.uid)?.active||!theme(o.theme))fail(409,'Activate user and verify theme first.');if(grant(db,o.uid,o.theme))fail(409,'Theme already granted.');if(d.days!==undefined){
      if(!Number.isInteger(d.days)||d.days<1||d.days>3650)fail(400,'Enter 1–3650 days.');
      const owner=user(o.uid),t=theme(o.theme);if(!t.published)fail(409,'Publish theme first.');
      const old=expiry(db,owner,t),c=ensureChannel(owner,t);
      if(old<=time){const score=db.scores[c.id];score.score=null;score.match=null;score.revision++;c.match=null;delete c.updated}
      owner.theme_expiry[t.id]=Math.max(time,old)+d.days*86400;
      owner.overlay_until=Math.max(0,...Object.values(owner.theme_expiry));
     }(db.grants[o.uid]??={})[o.theme]=true}o.status=d.decision;o.decided=time;mark();break}
   case 'public-content':result={videos:vals(db.videos).filter(v=>v.published),web:db.web};break;
   case 'save-video':{auth('admin');let id=d.id||'';if(id&&!get(db.videos,id))fail(404,'Video not found.');id=id||hex(12);const title=txt(d.title,200),url=txt(d.url,2000),poster=String(d.poster||'').trim();if(!title||!goodUrl(url)||(poster&&!(poster.length<=2000&&goodUrl(poster))&&!(poster.length<=600000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/u.test(poster))))fail(400,'Title and valid video URL required.');db.videos[id]={id,title,url,poster,published:!!d.published};mark();break}
   case 'delete-video':auth('admin');if(get(db.videos,d.id)){delete db.videos[d.id];mark()}break;
   case 'support-create':{const u=auth(),subject=txt(d.subject,200),message=txt(d.message,5000);if(!subject||!message)fail(400,'Subject and message required.');const id=hex(12);db.tickets[id]={id,uid:u.id,subject,message,category:txt(d.category,100),created:time,status:'open'};mark();break}
   case 'support-list':{const u=auth();result={tickets:vals(db.tickets).filter(t=>t.uid===u.id)};break}
   case 'support-update':{auth('admin');const t=get(db.tickets,d.id);if(!t)fail(404,'Ticket not found.');t.reply=txt(d.reply,5000);t.status=d.closed?'closed':'open';mark();break}
   case 'tournament-summary':{const u=auth();if(!Array.isArray(d.rows)||d.rows.length>300)fail(400,'Too many tournaments.');const rows=d.rows.map(r=>{if(!obj(r))fail(400,'Invalid tournament.');return {id:txt(r.id,100),name:txt(r.name,300),location:txt(r.location,300),teams:cleanInt(r.teams,10000),matches:cleanInt(r.matches,100000)}});db.tournaments[u.id]={rows,updated:time};mark();break}
   case 'admin-profile':{const u=auth('admin'),name=txt(d.name,150);if(!name)fail(400,'Name required.');u.name=name;mark();break}
   case 'admin-password':{const u=auth('admin');if(!checkHash(d.current,u.password))fail(403,'Current password is incorrect.');u.password=makeHash(password(d.password));u.epoch=(u.epoch||0)+1;dropSessions(u.id);setCookie=cookie('',0,secure,readToken(req,cookieName)?cookieName:'CRICSESSION');mark();break}
   default:fail(400,'Unknown action.');
  }
  if(!dirty)return response(status,result,setCookie);
  if(Buffer.byteLength(JSON.stringify(db))>8000000)fail(507,'Site storage limit reached. Contact administrator.');
  const write=await store.setJSON('state',db,record?{onlyIfMatch:record.etag}:{onlyIfNew:true});
  if(write?.modified===true)return response(status,result,setCookie);
  await new Promise(r=>setTimeout(r,10+Math.random()*40));
 }
 fail(409,'Concurrent update. Please try again.');
}catch(e){const status=e.status||500;if(status===500)console.error('CricOverlay storage error:',e.name);return response(status,{error:status===500?'Server storage error. Please retry.':e.message})}}}
