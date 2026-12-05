(async()=>{const user=await CricApp.ready;if(!user){const privateHashes=['#tournament-list','#create-tournament','#match-setup','#live-match'];const guard=()=>{if(privateHashes.includes(location.hash)){location.hash='home';CricApp.openLogin()}};window.addEventListener('hashchange',guard);guard();return}const $=id=>document.getElementById(id),key='cricoverlay.tournaments.v1.'+user.id,form=$('tournament-form'),teamInput=$('tournament-team'),status=$('tournament-status');let teams=[];
function read(){const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a:[]}
const syncKey=key+'.sync',notice=document.createElement('div');
notice.setAttribute('role','status');notice.style.cssText='position:fixed;bottom:12px;left:12px;z-index:9999;background:#182838;color:white;padding:9px;border-radius:6px';notice.hidden=true;
document.body.append(notice);
function syncNotice(message){notice.textContent=message;notice.hidden=!message}
let state=JSON.parse(localStorage.getItem(syncKey)||'null'),busy=null;
function changes(base,records){
 const old=new Map(base.records.map(t=>[t.id,t])),next=new Map(records.map(t=>[t.id,t]));
 return [...new Set([...old.keys(),...next.keys()])].filter(id=>JSON.stringify(old.get(id))!==JSON.stringify(next.get(id))).map(id=>({id,version:base.versions[id]||0,record:next.get(id)||null}));
}
function remember(remote){state=remote;localStorage.setItem(syncKey,JSON.stringify({revision:remote.revision,versions:remote.versions}));}
function saveRecords(records){localStorage.setItem(key,JSON.stringify(records));localStorage.setItem(key+'.pending',JSON.stringify(changes(state,records).map(({id,version,record})=>({id,version,record:record===null?null:true}))));queueMicrotask(syncWork)}
async function exchange(initial=false){
 const local=read(),cached=JSON.parse(localStorage.getItem(key+'.pending')||'[]');
 let remote=await CricApp.call('work-pull',initial?{}:{revision:state.revision});
 let pending=initial?cached.map(c=>({...c,record:c.record===true?local.find(t=>t.id===c.id)||null:c.record})):changes(state,read());
 if(initial&&!state){
  const ids=new Set(remote.records.map(t=>t.id));
  pending=local.filter(t=>!ids.has(t.id)&&!remote.versions[t.id]).map(t=>({id:t.id,version:0,record:t}));
 }
 let snapshot=JSON.stringify(read());
 if(pending.length){
  try{remote=await CricApp.call('work-save',{changes:pending})}
  catch(e){if(!e.message.includes('Tournament changed'))throw e;
   localStorage.setItem(key+'.conflict',JSON.stringify(read()));
   remote=await CricApp.call('work-pull');sessionStorage.setItem(key+'.warning','Another device saved first. Review the latest score before entering your change again.');
   snapshot=JSON.stringify(read());
  }
 }
 if(!remote.records)return;
 if(snapshot!==JSON.stringify(read())){
  // Retain edits made while the write was in flight, including changes to different tournaments.
  const later=changes({records:JSON.parse(snapshot),versions:{}},read()),merged=new Map(remote.records.map(t=>[t.id,t]));
  for(const c of later){if(c.record)merged.set(c.id,c.record);else merged.delete(c.id)}
  remember(remote);saveRecords([...merged.values()]);return;
 }
 const changed=JSON.stringify(read())!==JSON.stringify(remote.records);
 localStorage.setItem(key,JSON.stringify(remote.records));remember(remote);localStorage.removeItem(key+'.pending');
 if(changed&&!initial){location.reload();return}
 syncNotice(sessionStorage.getItem(key+'.warning')||'');sessionStorage.removeItem(key+'.warning');
}
function syncWork(){if(busy)return busy;busy=exchange().then(()=>true).catch(e=>{syncNotice('Sync pending: '+e.message);return false}).finally(()=>{busy=null});return busy}
try{await exchange(true)}catch(e){syncNotice('Unable to load account data. Reconnecting…');setTimeout(()=>location.reload(),5000);return}
setInterval(syncWork,3500);
let reportTimer,lastReport='',reportBusy=false;function scheduleReport(){clearTimeout(reportTimer);reportTimer=setTimeout(reportSummary,500)}async function reportSummary(){if(reportBusy){scheduleReport();return}try{const rows=read().map(t=>({id:String(t.id),name:String(t.name||''),location:String(t.location||''),teams:(t.teams||[]).length,matches:[t,...(t.extraStages||[])].reduce((n,st)=>n+(st.matches||[]).length,0)}));const sig=JSON.stringify(rows);if(sig===lastReport)return;reportBusy=true;await CricApp.call('tournament-summary',{rows});lastReport=sig}catch(e){console.warn('Tournament summary not synced:',e.message)}finally{reportBusy=false}}scheduleReport();

function renderTeams(){const list=$('tournament-teams');list.replaceChildren();teams.forEach((name,i)=>{const li=document.createElement('li'),span=document.createElement('span'),b=document.createElement('button');span.textContent=name;b.type='button';b.className='btn tournament-remove';b.textContent='REMOVE';b.onclick=()=>{teams.splice(i,1);renderTeams()};li.append(span,b);list.append(li)})}
function addTeam(){const name=teamInput.value.trim();if(!name){status.textContent='Enter a team name.';return}if(teams.some(x=>x.toLowerCase()===name.toLowerCase())){status.textContent='This team has already been added.';return}teams.push(name);teamInput.value='';status.textContent='';renderTeams();teamInput.focus()}
$('tournament-add-team').onclick=addTeam;teamInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTeam()}});
function reset(){form.reset();teams=[];status.textContent='';renderTeams()}
const stageOptions=Array.from($('tournament-stage').options).map(o=>o.value).filter(Boolean);
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function btn(txt,cls,fn){const n=el('button','btn '+cls,txt);n.type='button';n.onclick=fn;return n}
function openTeamAction(mode,name,onConfirm){
const d=$('team-action-dialog'),f=$('team-action-form'),input=$('team-action-name'),err=$('team-action-error'),submit=$('team-action-submit'),isEdit=mode==='edit',isAdd=mode==='add',hasField=isEdit||isAdd;
$('team-action-title').textContent=isAdd?'Add Team':isEdit?'Edit Team':'Delete Team';$('team-action-field').hidden=!hasField;input.disabled=!hasField;input.required=hasField;input.value=name;input.placeholder='ENTER TEAM NAME';err.textContent='';
const message=$('team-action-message');message.hidden=hasField;message.textContent=hasField?'':'Are you sure you want to delete '+name+'? All saved players for this team will also be removed.';
submit.textContent=isAdd?'ADD TEAM':isEdit?'SAVE CHANGES':'DELETE';submit.className='btn '+(isAdd?'team-add-confirm':isEdit?'primary':'danger');$('team-action-close').onclick=$('team-action-cancel').onclick=()=>d.close();
f.onsubmit=e=>{e.preventDefault();const value=input.value.trim();if(hasField&&!value){err.textContent='Enter a team name.';return}const error=onConfirm(value);if(error){err.textContent=error;return}d.close()};d.showModal();if(hasField){input.focus();input.select()}else{$('team-action-cancel').focus()}}
// Store small, decoded raster portraits with the existing browser-local roster.
const squadPhotoPattern=/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
async function makeSquadPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Choose a JPG, PNG or WebP photo up to 10 MB.');
 const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>40000000)throw Error('Image dimensions are too large.');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');const side=Math.min(im.naturalWidth,im.naturalHeight);for(const size of [160,128,96]){canvas.width=canvas.height=size;ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,0,0,size,size);for(const quality of [.85,.7,.5]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=16000)return data;}}throw Error('Could not compress photo.');}finally{URL.revokeObjectURL(url)}
}
function openSquad(team,players,onSave){
 const d=$('squad-dialog'),rows=$('squad-rows'),count=$('squad-count'),err=$('squad-error'),save=$('squad-save');
 let draft=players.map(p=>typeof p==='string'?{name:p,role:'Batsman',flags:[],photo:''}:{...p,name:p.name||'',role:p.role||'Batsman',flags:Array.isArray(p.flags)?p.flags.filter(f=>['C','VC','WK'].includes(f)).slice(-1):[],photo:typeof p.photo==='string'&&squadPhotoPattern.test(p.photo)&&p.photo.length<=16000?p.photo:''});
 const blank=()=>({name:'',role:'Batsman',flags:[],photo:''});while(draft.length<11)draft.push(blank());$('squad-team-label').textContent=team;err.textContent='';let closed=false;const pending=new Set();
 function updateCount(){count.textContent='SQUAD MEMBERS ('+draft.filter(p=>p.name.trim()).length+' FILLED)';save.disabled=pending.size>0;}
 function draw(){rows.replaceChildren();draft.forEach((p,i)=>{
  const row=el('div','squad-row'),input=el('input'),select=el('select'),flags=el('div','squad-flags'),photo=el('div','squad-photo'),pick=el('button','squad-photo-pick'),file=el('input','squad-photo-file');
  file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;pick.type='button';pick.title='Click or drop a photo';pick.setAttribute('aria-label','Upload photo for player '+(i+1));
  if(p.photo){const im=el('img');im.src=p.photo;im.alt='Player photo';pick.append(im)}else{pick.append(el('span','squad-photo-plus','+'),el('span','squad-photo-label','PHOTO'))}
  if(pending.has(p)){pick.disabled=true;pick.textContent='…';}
  async function upload(f){if(!f||closed||pending.has(p))return;pending.add(p);pick.disabled=true;pick.textContent='…';updateCount();err.textContent='';try{const data=await makeSquadPhoto(f);if(!closed&&draft.includes(p))p.photo=data;}catch(e){if(!closed&&draft.includes(p))err.textContent='Player '+(draft.indexOf(p)+1)+': '+(e.message||'Could not read photo.');}finally{pending.delete(p);if(!closed){draw();}}}
  pick.onclick=()=>file.click();file.onchange=()=>{const f=file.files[0];file.value='';upload(f)};
  for(const event of ['dragenter','dragover'])pick.addEventListener(event,e=>{e.preventDefault();e.stopPropagation();pick.classList.add('dragging');if(e.dataTransfer)e.dataTransfer.dropEffect='copy'});
  pick.addEventListener('dragleave',()=>pick.classList.remove('dragging'));pick.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();pick.classList.remove('dragging');upload(e.dataTransfer?.files[0])});
  photo.append(pick,file);if(p.photo&&!pending.has(p)){const clear=el('button','squad-photo-clear','×');clear.type='button';clear.title='Remove photo';clear.setAttribute('aria-label','Remove photo for player '+(i+1));clear.onclick=()=>{p.photo='';draw()};photo.append(clear)}
  input.placeholder='Player '+(i+1)+' Name';input.value=p.name;input.setAttribute('aria-label',input.placeholder);input.oninput=()=>{p.name=input.value;updateCount()};
  for(const role of ['Batsman','Bowler','All-rounder','Wicket Keeper']){const o=el('option','',role);o.value=role;select.append(o)}select.value=p.role;select.setAttribute('aria-label','Playing role');select.onchange=()=>p.role=select.value;
  for(const f of ['C','VC','WK']){const b=el('button','',f);b.type='button';b.setAttribute('aria-pressed',String(p.flags.includes(f)));b.onclick=()=>{if(p.flags.includes(f))p.flags=[];else{if(f!=='WK')draft.forEach(q=>q.flags=q.flags.filter(x=>x!==f));p.flags=[f]}draw()};flags.append(b)}
  const remove=el('button','squad-remove','×');remove.type='button';remove.setAttribute('aria-label','Remove player row');remove.onclick=()=>{draft.splice(i,1);pending.delete(p);draw()};row.append(el('span','squad-number',String(i+1)+'.'),photo,input,select,flags,remove);rows.append(row);
 });updateCount()}
 d.ondragover=e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()};d.ondrop=e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()};
 d.addEventListener('close',()=>{closed=true;pending.clear();save.disabled=false},{once:true});
 $('squad-add').onclick=()=>{draft.push(blank());draw();rows.lastElementChild.scrollIntoView({block:'nearest'})};$('squad-close').onclick=$('squad-cancel').onclick=()=>d.close();save.onclick=()=>{if(pending.size)return;const filled=draft.filter(p=>p.name.trim()).map(p=>({...p,name:p.name.trim()}));if(draft.some(p=>p.photo&&!p.name.trim())){err.textContent='Enter a player name for each uploaded photo.';return}if(new Set(filled.map(p=>p.name.toLowerCase())).size!==filled.length){err.textContent='Duplicate player names are not allowed.';return}try{if(onSave(filled)===false)throw Error('Could not save squad. Browser storage may be full.');}catch(e){err.textContent=e.message||'Could not save squad.';return}d.close()};draw();d.showModal();
}
function allStages(t){return [t,...(Array.isArray(t.extraStages)?t.extraStages:[])]}
function openTournamentAction(mode,t,onConfirm){
 const d=$('tournament-action-dialog'),f=$('tournament-action-form'),body=$('tournament-action-body'),err=$('tournament-action-error'),submit=$('tournament-action-submit');body.replaceChildren();err.textContent='';d.classList.toggle('compact',mode!=='stage');$('tournament-action-title').textContent=mode==='stage'?'ADD NEW STAGE':mode==='edit'?'EDIT TOURNAMENT':'DELETE TOURNAMENT';submit.textContent=mode==='stage'?'ADD':mode==='edit'?'SAVE CHANGES':'DELETE';submit.className='btn '+(mode==='delete'?'danger':'primary');$('tournament-action-close').onclick=$('tournament-action-cancel').onclick=()=>d.close();
 function field(label,input,id){const wrap=el('div'),lab=el('label','field',label);input.id=id;lab.htmlFor=id;wrap.append(lab,input);body.append(wrap)}
 let collect;
 if(mode==='stage'){const select=el('select');select.required=true;const placeholder=el('option','','CHOOSE STAGE TYPE');placeholder.value='';placeholder.disabled=true;placeholder.selected=true;select.append(placeholder);for(const stage of stageOptions){const o=el('option','',stage);o.value=stage;select.append(o)}field('STAGE TYPE',select,'next-stage-type');const group=el('div'),tools=el('div','stage-select-tools'),list=el('div','stage-select-list'),checks=[];group.append(el('div','field','SELECT TEAMS'));const yes=el('button','','Select All'),no=el('button','','Deselect All');yes.type=no.type='button';yes.onclick=()=>checks.forEach(c=>c.checked=true);no.onclick=()=>checks.forEach(c=>c.checked=false);tools.append(yes,no);group.append(tools,list);for(const name of [...new Set(allStages(t).flatMap(st=>st.teams))]){const label=el('label'),check=el('input'),text=el('span','',name+' ');check.type='checkbox';check.value=name;checks.push(check);text.append(el('small','', '('+(Object.hasOwn(t.players,name)?t.players[name].length:0)+' players)'));label.append(check,text);list.append(label)}body.append(group,el('p','','The new stage will be added to "'+t.name+'" with the selected teams.'));collect=()=>{const teams=checks.filter(c=>c.checked).map(c=>c.value);if(!teams.length)return {error:'Select at least one team.'};return {stage:select.value,teams}};
 }else if(mode==='edit'){const name=el('input'),venue=el('input');name.required=venue.required=true;name.value=t.name;venue.value=t.location;field('TOURNAMENT NAME',name,'edit-tournament-name');field('LOCATION',venue,'edit-tournament-location');collect=()=>name.value.trim()&&venue.value.trim()?{name:name.value.trim(),location:venue.value.trim()}:{error:'Enter tournament name and location.'};
 }else{body.append(el('p','','Are you sure you want to delete '+t.name+'?'),el('p','','All stages and saved players for this tournament will also be removed.'));collect=()=>({})}
 f.onsubmit=e=>{e.preventDefault();const data=collect();if(data.error){err.textContent=data.error;return}if(onConfirm(data)!==false)d.close();else err.textContent='Could not save changes.'};d.showModal();}


let liveRef=null,liveData=null,liveTournament=null,liveRun=null,livePendingWicketDraft=null,liveInitialSelections=null;
const liveMsg=message=>$('live-status').textContent=message;
const shortTeam=name=>{const value=String(name||'').trim();if(!value)return 'TEAM';const words=value.split(/\s+/).filter(Boolean);return (words.length>1?words.map(x=>x[0]).join(''):value.slice(0,3)).toUpperCase().slice(0,3)};
function livePlayers(team){return (liveTournament.players?.[team]||[]).map(p=>typeof p==='string'?p:p.name).filter(Boolean)}
function livePlayersByRole(team,kind){
 const roster=liveTournament.players?.[team]||[];
 const allowed=kind==='batter'?['Batsman','All-rounder','Wicket Keeper']:['Bowler','All-rounder'];
 const filtered=roster.filter(p=>typeof p==='string'||allowed.includes(p.role||'Batsman')).map(p=>typeof p==='string'?p:p.name).filter(Boolean);
 return filtered.length?filtered:livePlayers(team);
}
function recoverLegacySixes(sc){if(sc.sixes!==undefined&&sc.sixes!==null&&Number.isFinite(Number(sc.sixes)))return Number(sc.sixes);const states=[...(Array.isArray(sc.history)?sc.history:[]),sc];let count=0;for(let i=1;i<states.length;i++){const before=states[i-1].batStats||{},after=states[i].batStats||{},names=new Set([...Object.keys(before),...Object.keys(after)]);let batterRuns=0;for(const name of names)batterRuns+=(Number(after[name]?.r)||0)-(Number(before[name]?.r)||0);if(batterRuns===6)count++;}if(!count)count=(Array.isArray(sc.currentOverDeliveries)?sc.currentOverDeliveries:[]).filter(x=>String(typeof x==='object'?(x.label??''):x)==='6').length;return count;}
function fillLiveSelect(id,names,value){const select=$(id);select.replaceChildren(new Option('Select player',''));for(const name of names)select.add(new Option(name,name));select.value=value||'';}
function liveSetup(){const m=liveData,sc=m.scoring;const winner=$('live-winner').value,decision=$('live-decision').value,firstBat=decision==='Bat'?winner:(winner===m.team1?m.team2:m.team1),bat=Number(sc.inningsNumber||1)===2?(sc.batting||firstBat):firstBat,bowl=Number(sc.inningsNumber||1)===2?(sc.bowling||(bat===m.team1?m.team2:m.team1)):(bat===m.team1?m.team2:m.team1);fillLiveSelect('live-striker',livePlayersByRole(bat,'batter'),sc.striker);fillLiveSelect('live-nonstriker',livePlayersByRole(bat,'batter'),sc.nonStriker);fillLiveSelect('live-bowler',livePlayersByRole(bowl,'bowler'),sc.bowler);const batters=livePlayersByRole(bat,'batter'),bowlers=livePlayersByRole(bowl,'bowler');if(!sc.started){if(!$('live-striker').value)$('live-striker').value=batters[0]||'';if(!$('live-nonstriker').value)$('live-nonstriker').value=batters[1]||'';if(!$('live-bowler').value)$('live-bowler').value=bowlers[0]||'';sc.batting=bat;liveDraw();}$('live-toss').textContent=sc.winner&&sc.decision?'🪙  Toss: '+shortTeam(sc.winner)+' won the toss & elected to '+sc.decision:'Toss: Not set';}
function liveSave(){try{const records=read(),t=records.find(x=>x.id===liveRef.t),st=t&&allStages(t)[liveRef.s],m=st?.matches?.find(x=>x.id===liveRef.m);if(!m)throw Error();m.scoring=liveData.scoring;m.innings=Array.isArray(liveData.innings)?liveData.innings:[];saveRecords(records);scheduleReport();queueMicrotask(autoBroadcast);return true}catch{liveMsg('Could not save scoring data.');return false}}
function liveDrawDeliveries(sc){
 const row=$('live-deliveries');row.replaceChildren();if(!sc.started)return;
 const all=Array.isArray(sc.currentOverDeliveries)?sc.currentOverDeliveries:[];
 // Show at most the latest eight deliveries from the CURRENT over only.
 // Saving the next bowler clears this list, so the next over starts with an empty row.
 for(const item of all.slice(-8)){
  const value=String(typeof item==='object'?(item.label??''):item);if(!value)continue;
  let display=value,kind='';
  if(/^wd/i.test(value)){kind='wide';const extra=value.match(/\+(\d+)$/);display=extra?'WD\n+'+extra[1]:'WD';}
  else if(/^nb/i.test(value)){kind='noball';const extra=value.match(/\+(\d+)$/);display=extra?'NB\n+'+extra[1]:'NB';}
  else if(/lb$/i.test(value)){kind='legbye';const runs=value.match(/^(\d+)/)?.[1]||'0';display=Number(runs)>0?runs+'\nLB':'LB';}
  else if(/b$/i.test(value)&&value!=='W'){kind='bye';const runs=value.match(/^(\d+)/)?.[1]||'0';display=Number(runs)>0?runs+'B':'B';}
  else if(value==='W')kind='wicket';
  else if(/^[46]$/.test(value))kind='boundary '+(value==='4'?'four':'six');
  const ball=el('span','live-delivery'+(kind?' '+kind:''),display);
  ball.dataset.overlayLabel=value;ball.title=value;ball.setAttribute('aria-label',value);
  row.append(ball);
 }
}
let previewTickerIndex=0;
function updatePreviewTicker(){if(!liveData?.scoring?.started)return;const n=$('live-auto-text');if(!n)return;const sc=liveData.scoring,info=scoreboardInfo(liveTournament,liveData),items=['SIX: '+(sc.sixes||0)+' | FOUR: '+(sc.fours||0),info.CRR,info.EXTRA,info.TOSS,liveTournament.name,...(sc.target?[info.RR,info.WINFIRE]:[])].filter(Boolean);const value=items[previewTickerIndex%items.length];if(n.textContent===value&&n.dataset.phase===String(previewTickerIndex))return;n.dataset.phase=String(previewTickerIndex);n.textContent=value;n.classList.remove('ticker-slide');void n.offsetWidth;if(n.scrollWidth>n.parentElement.clientWidth){n.style.setProperty('--ticker-distance',Math.max(0,n.scrollWidth-n.parentElement.clientWidth)+'px');n.classList.add('ticker-slide')}}
setInterval(()=>{previewTickerIndex++;updatePreviewTicker()},6000);
function liveDraw(){
 const m=liveData,sc=m.scoring,inn=Number(sc.inningsNumber||1),second=inn===2,target=Number(sc.target||0);
 $('live-versus').textContent=String(m.team1||'TEAM A').toUpperCase()+' VS '+String(m.team2||'TEAM B').toUpperCase();
 $('live-heading').textContent=sc.ended?(second?'2ND INNINGS COMPLETE':'1ST INNINGS COMPLETE'):sc.started?(second?'2ND INNINGS IN PROGRESS':'1ST INNINGS IN PROGRESS'):(second?'2ND INNINGS NOT STARTED':'INNINGS NOT STARTED');
 if(second&&sc.ended){
  if(sc.targetReached)$('live-instruction').textContent=String(sc.batting||'TEAM').toUpperCase()+' WON BY '+Math.max(0,10-sc.wickets)+' WICKETS';
  else if(sc.runs===target-1)$('live-instruction').textContent='MATCH TIED';
  else $('live-instruction').textContent=String(sc.bowling||'TEAM').toUpperCase()+' WON BY '+Math.max(0,target-1-sc.runs)+' RUNS';
 }else if(second)$('live-instruction').textContent=sc.started?'TARGET: '+target+'  |  NEED '+Math.max(0,target-sc.runs)+' RUNS':'TARGET: '+target+'  |  SELECT OPENING BATTERS AND BOWLER';
 else $('live-instruction').textContent=sc.started?'Live scoring controls':'Setup teams and click Start 1st Innings to initialize scoreboard';
 $('live-setup').hidden=true;const started=sc.started===true;document.querySelector('#live-match-page .live-score').hidden=!started;$('live-score-wait').hidden=started;
 $('live-start').textContent=second?(sc.ended?'INNINGS COMPLETE':'START 2ND INNINGS'):(sc.ended?'START 2ND INNINGS':'START 1ST INNINGS');
 $('live-start').disabled=(second&&sc.ended)||(sc.started&&!sc.ended);
 $('live-change-toss').disabled=sc.started||second;
 $('live-batting').textContent=shortTeam(sc.batting||m.team1);
 $('live-total').textContent=sc.runs+'-'+sc.wickets;
 $('live-overs').textContent=Math.floor(sc.balls/6)+'.'+sc.balls%6+' / '+m.overs;
 sc.fours??=0;sc.sixes??=0;
 $('live-fours').textContent='FOURS - '+sc.fours;$('live-sixes').textContent='SIX - '+sc.sixes;updatePreviewTicker();
 $('live-bat1').textContent=sc.started&&sc.striker?sc.striker:'BATTER 1';
 $('live-bat2').textContent=sc.started&&sc.nonStriker?sc.nonStriker:'BATTER 2';
 $('live-bowl').textContent=sc.started&&sc.bowler?sc.bowler:'BOWLING 1';
 for(const [id,name] of [['live-bat1stat',sc.striker],['live-bat2stat',sc.nonStriker]]){
  const stat=sc.batStats?.[name]||{r:0,b:0};$(id).textContent=stat.r+'  '+stat.b;
 }
 const bs=sc.bowlStats?.[sc.bowler]||{w:0,r:0,b:0};
 $('live-bowlstat').textContent=(bs.w||0)+'-'+(bs.r||0)+'  '+Math.floor((bs.b||0)/6)+'.'+(bs.b||0)%6;$('live-bowlstat').dataset.speed=speedShown&&ballSpeed?ballSpeed+' KM/H':'';
 liveDrawDeliveries(sc);
 const locked=!sc.started||!!sc.ended||!!sc.needsBatter||!!sc.needsBowler||!!livePendingWicketDraft;
 for(const button of $('live-runs').children)button.disabled=button.textContent==='EDIT'?!sc.started||!!livePendingWicketDraft:locked;for(const input of $('live-extras').querySelectorAll('input,select'))input.disabled=locked;refreshGraphicAvailability();
 swapLive.disabled=locked;const controls=$('live-secondary-actions').children;controls[0].disabled=locked;controls[1].disabled=!sc.started||!!sc.ended||!!sc.needsBatter||!!livePendingWicketDraft;controls[2].disabled=false;controls[3].disabled=false;
}
function openLive(t,st,m){pendingWagonIndex=null;previewTickerIndex=0;clearInterval(weatherRefresh);weatherData=null;weatherRequest++;stopReplay();airEvents=null;clearTimeout(graphicTimer);graphic='';graphicToken++;manualCards={};customText='';textScroll=false;ballSpeed=null;speedShown=false;wagonEnabled=false;logoKey='';uploadedLogoKey='';paintLogoButton();adKey='';mediaPlay=null;$('live-speed').checked=false;$('live-wagon').checked=false;displayHidden=false;scoreVisible=true;paintGraphicButtons();livePendingWicketDraft=null;liveInitialSelections=null;liveRef={t:t.id,s:allStages(t).indexOf(st),m:m.id};liveTournament=t;liveData=m;automatic=true;try{automatic=sessionStorage.getItem('cricoverlay.auto.'+overlayKey())!=='false'}catch{}secondary[3].setAttribute('aria-pressed',String(automatic));m.scoring??={started:false,runs:0,wickets:0,balls:0,fours:0,sixes:0,batStats:{},history:[]};m.scoring.runs??=0;m.scoring.wickets??=0;m.scoring.balls??=0;m.scoring.inningsNumber??=1;m.innings??=[];m.scoring.fours??=0;m.scoring.sixes=recoverLegacySixes(m.scoring);m.scoring.batStats??={};m.scoring.bowlStats??={};m.scoring.history??=[];m.scoring.deliveryHistory??=[...(Array.isArray(m.scoring.currentOverDeliveries)?m.scoring.currentOverDeliveries:[])];compactHistory(m.scoring);for(const inn of m.innings)compactHistory(inn);if(m.scoring.freeHit==null){let pending=false;for(const d of m.scoring.deliveryHistory){if(d.noBall||/^Nb/.test(d.label))pending=true;else if(d.legal)pending=false}m.scoring.freeHit=pending}try{sessionStorage.setItem('cricoverlay.live.'+user.id,JSON.stringify(liveRef))}catch{}$('live-winner').replaceChildren(new Option(m.team1,m.team1),new Option(m.team2,m.team2));$('live-winner').value=m.scoring.winner||m.team1;$('live-decision').value=m.scoring.decision||'Bat';$('live-setup').hidden=true;liveSetup();clearBall();liveMsg('');$('live-storage').textContent='Storage: '+(new Blob([JSON.stringify(read())]).size/1024).toFixed(1)+' KB (local) ⓘ';liveDraw();location.hash='live-match';if(window.CricBroadcast.active())autoBroadcast();else refreshBroadcast();queueMicrotask(openPendingPlayer);}
const liveDialog=document.createElement('dialog');liveDialog.id='live-match-dialog';document.body.append(liveDialog);
function liveModal(mode){
 const m=liveData,sc=m.scoring;
 if(sc.started)return;
 const second=mode==='second-innings';
 if(mode==='innings'||second)liveInitialSelections??={striker:sc.striker||'',nonStriker:sc.nonStriker||'',bowler:sc.bowler||''};
 liveDialog.dataset.mode=mode;
 liveDialog.innerHTML='<div class="lm-head"><h2></h2><button type="button" class="lm-close" aria-label="Close">×</button></div><form class="lm-body"><p class="lm-note"></p><div class="lm-fields"></div><p class="lm-error" role="alert"></p><div class="lm-actions"><button type="button" class="lm-cancel">CANCEL</button><button type="submit" class="lm-confirm"></button></div></form>';
 const q=x=>liveDialog.querySelector(x),fields=q('.lm-fields');
 fields.style.display='grid';fields.style.gap='12px';
 q('h2').textContent=mode==='toss'?'CHANGE TOSS':second?'START 2ND INNINGS':'START 1ST INNINGS';
 q('.lm-confirm').textContent=mode==='toss'?'SAVE TOSS':second?'START 2ND INNINGS':'START INNINGS';
 q('.lm-close').onclick=q('.lm-cancel').onclick=()=>{liveDialog.close();if(mode==='innings'||second)liveInitialSelections=null};
 function field(label,values,current,team,selectionKey){
  const l=document.createElement('label'),sel=document.createElement('select');
  l.textContent=label;sel.add(new Option('Select',''));
  for(const v of values)sel.add(new Option(v,v));
  if(team)sel.add(new Option('+ ADD PLAYER','__add_player__'));
  sel.value=current||'';
  if(team){
   sel.dataset.previous=sel.value;
   sel.addEventListener('change',()=>{
    if(sel.value==='__add_player__'){
     const previous=sel.dataset.previous||'';sel.value=previous;
     if(liveInitialSelections)liveInitialSelections[selectionKey]=previous;
     liveDialog.close();
     const squadDialog=$('squad-dialog');
     const reopen=()=>{if(!liveDialog.open)liveModal(mode)};
     squadDialog.addEventListener('close',reopen,{once:true});
     openSquad(team,liveTournament.players?.[team]||[],filled=>{
      const records=read(),record=records.find(x=>x.id===liveRef.t);if(!record)return false;
      record.players??={};record.players[team]=filled;
      saveRecords(records);scheduleReport();liveTournament.players??={};liveTournament.players[team]=filled;queueMicrotask(autoBroadcast);
     });
     return;
    }
    sel.dataset.previous=sel.value;
    if(liveInitialSelections)liveInitialSelections[selectionKey]=sel.value;
   });
  }
  l.append(sel);fields.append(l);return sel;
 }
 if(mode==='toss'){
  q('.lm-note').textContent='Select the toss winner and decision.';
  const winner=field('TOSS WINNER',[m.team1,m.team2],$('live-winner').value),decision=field('ELECTED TO',['Bat','Bowl'],$('live-decision').value);
  q('form').onsubmit=e=>{
   e.preventDefault();
   if(!winner.value||!decision.value){q('.lm-error').textContent='Select toss winner and decision.';return}
   $('live-winner').value=winner.value;$('live-decision').value=decision.value;
   sc.winner=winner.value;sc.decision=decision.value;liveSetup();liveSave();liveDialog.close();liveMsg('Toss updated.');
  };
 }else{
  let bat,bowl;
  if(second){bat=sc.batting;bowl=sc.bowling;}
  else{const winner=$('live-winner').value,decision=$('live-decision').value;bat=decision==='Bat'?winner:(winner===m.team1?m.team2:m.team1);bowl=bat===m.team1?m.team2:m.team1;}
  q('.lm-note').hidden=true;
  function setupHeading(team,title){
   const group=document.createElement('div');group.className='lm-setup-heading';
   const name=document.createElement('strong');name.textContent=String(team||'').toUpperCase();
   const heading=document.createElement('span');heading.textContent=title;group.append(name,heading);fields.append(group);
  }
  setupHeading(bat,'BATTER SETUP');
  const a=field('STRIKE BATTER',livePlayersByRole(bat,'batter'),liveInitialSelections.striker,bat,'striker');
  const b=field('NON-STRIKE BATTER',livePlayersByRole(bat,'batter'),liveInitialSelections.nonStriker,bat,'nonStriker');
  setupHeading(bowl,'BOWLER SETUP');
  const c=field('SELECT BOWLER',livePlayersByRole(bowl,'bowler'),liveInitialSelections.bowler,bowl,'bowler');
  q('form').onsubmit=e=>{
   e.preventDefault();
   if(!a.value||!b.value||a.value===b.value||!c.value){q('.lm-error').textContent='Select two different batters and a bowler. Add squad players if needed.';return}
   Object.assign(sc,{started:true,wicketLimit:Math.min(10,Math.max(1,livePlayers(bat).length-1)),striker:a.value,nonStriker:b.value,bowler:c.value,batting:bat,bowling:bowl,needsBatter:null,needsBowler:false,overComplete:false});
   if(!second){sc.winner=$('live-winner').value;sc.decision=$('live-decision').value;sc.inningsNumber=1;}
   liveInitialSelections=null;liveSave();liveDraw();liveDialog.close();liveMsg(second?'Second innings started. Target: '+sc.target:'First innings started.');
  };
 }
 liveDialog.showModal();
}
$('live-change-toss').onclick=()=>liveModal('toss');
$('live-start').onclick=()=>{
 const sc=liveData?.scoring;if(!sc)return;if(!sc.started&&Number(sc.inningsNumber||1)===1&&(!sc.winner||!sc.decision)){liveMsg('Save the toss first, then start the innings.');liveModal('toss');return}
 if(sc?.inningsNumber===1&&sc.ended&&!liveData.innings?.[1]){
  const first=JSON.parse(JSON.stringify(sc));
  liveData.innings??=[];liveData.innings[0]=first;
  liveData.scoring={started:false,runs:0,wickets:0,balls:0,fours:0,sixes:0,batStats:{},bowlStats:{},history:[],deliveryHistory:[],currentOverDeliveries:[],inningsNumber:2,batting:first.bowling,bowling:first.batting,target:first.runs+1,winner:first.winner,decision:first.decision};
  airEvents=null;liveInitialSelections=null;liveDraw();liveSave();liveModal('second-innings');return;
 }
 if(sc?.inningsNumber===2&&!sc.started){liveModal('second-innings');return}
 liveModal('innings');
};
function liveButtons(id,labels){for(const label of labels){const b=btn(label,'',()=>{});b.disabled=true;$(id).append(b)}}
liveButtons('live-main-actions',['TOSS WINNER','SWAP BATTER','TEAM VS TEAM','PHO-TEAM 1','PHO-TEAM 2','2 TEAM XI','MATCH SUMMARY','BATT SUMMARY 1','BOWL SUMMARY 1','BATT SUMMARY 2','BOWL SUMMARY 2']);const swapLive=$('live-main-actions').children[1];swapLive.disabled=false;swapLive.onclick=()=>{if(!liveData)return;const sc=liveData.scoring;if(!sc.started||sc.ended||sc.needsBatter||sc.needsBowler||livePendingWicketDraft||!sc.striker||!sc.nonStriker){liveMsg('Select two batters first.');return}snapshot(sc);[sc.striker,sc.nonStriker]=[sc.nonStriker,sc.striker];$('live-striker').value=sc.striker;$('live-nonstriker').value=sc.nonStriker;liveSave();liveDraw();liveMsg('Batters swapped.');};liveButtons('live-secondary-actions',['RETIRE BATTER','CHANGE BOWLER','UNDO','AUTO']);liveButtons('live-profiles',['STRIKE BATTER','NON STRIKE BATTER']);liveButtons('live-leaders',['TOP RUN SCORER','TOP WICKET TAKER']);$('live-leaders').children[0].classList.add('live-cyan');$('live-leaders').children[1].classList.add('live-green');for(const line of ['LAST WICKET|BOWLER STATS|TARGET|NEED RUN|PARTNERSHIP|PLAYER POSITION|FOW|WORM CHART|MANHATTAN CHART|WAGON','D-PENDING|OUT|NOT OUT|FREE HIT BALL|HAT-TRICK BALL|P1|P2|P3','TOUR BOUNDARIES|CRR|RR|EXTRAS|TOSS|TOUR NAME|WINFIRE']){const r=el('div','live-row');for(const label of line.split('|'))r.append(btn(label,'',()=>{}));$('live-graphics').append(r)}const final=$('live-final-actions');for(const label of ['POINTS TABLE','REPLAY','WEATHER'])final.append(btn(label,'',()=>{}));
function clearBall(){liveRun=null;const end=$('live-runout-end');if(end){end.hidden=true;end.value='striker';}for(const b of $('live-runs').children)b.classList.remove('run-selected');for(const c of $('live-extras').querySelectorAll('input'))c.checked=false;}
$('live-extras').addEventListener('change',()=>{$('live-runout-end').hidden=!$('live-extras').querySelector('input[value="Wicket"]').checked||$('live-extras').querySelector('select').value!=='Run Out'});
function chooseRun(n,b){const sc=liveData?.scoring;if(!sc?.started||sc.ended||sc.needsBatter||sc.needsBowler||livePendingWicketDraft)return;liveRun=n;for(const x of $('live-runs').children)x.classList.toggle('run-selected',x===b);recordLiveBall();}
for(const n of [0,1,2,3,4,6]){const b=btn(String(n),'live-cyan',()=>chooseRun(n,b));$('live-runs').append(b)}
const more=btn('MORE RUNS','live-more-run',openMoreRuns);$('live-runs').append(more);
const edit=btn('EDIT','live-more-run',openEditScore);$('live-runs').append(edit);
function scoreDialog(title,mode){liveDialog.dataset.mode=mode;liveDialog.replaceChildren();const head=el('div','lm-head');head.append(el('h2','',title),btn('×','lm-close',()=>liveDialog.close()));const form=el('form','lm-body score-edit-form');liveDialog.append(head,form);return form;}
function stepScoreValue(value,max,overs,delta){const parsed=overs?parseEditOvers(value):Number(value);const n=Math.min(overs?Number(max)*6:Number(max),Math.max(0,(Number.isFinite(parsed)?Math.trunc(parsed):0)+delta));return overs?Math.floor(n/6)+'.'+n%6:String(n);}
function scoreField(row,label,value,max,overs=false){const l=el('label','',label),i=el('input'),wrap=el('div','score-number-wrap'),arrows=el('div','score-number-arrows');i.type=overs?'text':'number';i.inputMode=overs?'decimal':'numeric';i.required=true;i.value=String(value);if(!overs){i.min='0';i.max=String(max);i.step='1';}else{i.pattern='[0-9]+(\\.[0-5])?';}const step=delta=>{i.value=stepScoreValue(i.value,max,overs,delta);i.dispatchEvent(new Event('input',{bubbles:true}));};for(const [symbol,delta,verb] of [['▲',1,'Increase'],['▼',-1,'Decrease']]){const b=btn(symbol,'score-number-step',()=>step(delta));b.setAttribute('aria-label',verb+' '+label);arrows.append(b);}i.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1);}});wrap.append(i,arrows);l.append(wrap);row.append(l);return i;}
function scoreActions(form,submit){const error=el('p','lm-error'),actions=el('div','lm-actions'),save=el('button','lm-confirm',submit);save.type='submit';actions.append(btn('CANCEL','lm-cancel',()=>liveDialog.close()),save);form.append(error,actions);return error;}
function openMoreRuns(){if(more.disabled||liveDialog.open)return;const f=scoreDialog('MORE RUNS','more-runs'),row=el('div','score-edit-row');const n=scoreField(row,'RUNS',0,99);f.append(row);scoreActions(f,'ADD RUNS');f.onsubmit=e=>{e.preventDefault();if(!n.checkValidity())return;liveDialog.close();chooseRun(Number(n.value),more)};liveDialog.showModal();n.focus();n.select();}
function parseEditOvers(v){const m=/^(\d+)(?:\.([0-5]))?$/.exec(String(v).trim());return m?Number(m[1])*6+Number(m[2]||0):NaN;}
function openEditScore(){const sc=liveData?.scoring;if(!sc?.started||liveDialog.open)return;const f=scoreDialog('EDIT MATCH SCORE','edit-score');const row=(cls='')=>{const r=el('div','score-edit-row '+cls);f.append(r);return r};const ov=b=>Math.floor((b||0)/6)+'.'+(b||0)%6;const limit=sc.wicketLimit??Math.min(10,Math.max(1,livePlayers(sc.batting).length-1));const top=row('score-edit-three'),runs=scoreField(top,'RUNS',sc.runs,99999),wickets=scoreField(top,'WICKETS',sc.wickets,limit),overs=scoreField(top,'OVERS',ov(sc.balls),liveData.overs,true);
 function player(r,team,name){const l=el('label','','NAME'),i=el('select');for(const n of [...new Set([name,...livePlayers(team)].filter(Boolean))])i.add(new Option(n,n));i.value=name;l.append(i);r.append(l);return i;}
 function batter(name){const r=row('score-edit-batter'),v=sc.batStats?.[name]||{},p=player(r,sc.batting,name),a=scoreField(r,'RUNS',v.r||0,99999),b=scoreField(r,'BALLS',v.b||0,99999);p.onchange=()=>{const x=sc.batStats?.[p.value]||{};a.value=x.r||0;b.value=x.b||0};return {p,a,b};}
 const a=batter(sc.striker),b=batter(sc.nonStriker),r=row('score-edit-bowler'),v=sc.bowlStats?.[sc.bowler]||{},bowler=player(r,sc.bowling,sc.bowler),br=scoreField(r,'RUNS',v.r||0,99999),bw=scoreField(r,'WICKETS',v.w||0,limit),bo=scoreField(r,'OVERS',ov(v.b),liveData.overs,true);bowler.onchange=()=>{const x=sc.bowlStats?.[bowler.value]||{};br.value=x.r||0;bw.value=x.w||0;bo.value=ov(x.b)};const error=scoreActions(f,'SAVE');f.onsubmit=e=>{e.preventDefault();const balls=parseEditOvers(overs.value),bb=parseEditOvers(bo.value),total=Number(runs.value),w=Number(wickets.value);if(!f.checkValidity()||!Number.isFinite(balls)||!Number.isFinite(bb)||balls>liveData.overs*6||bb>balls||a.p.value===b.p.value||Number(a.a.value)+Number(b.a.value)>total||Number(br.value)>total||Number(bw.value)>w){error.textContent='Check totals, player names and overs (0–5 balls after decimal).';return}if([a.p.value,b.p.value].some(n=>(sc.dismissed||[]).includes(n))&&w>=sc.wickets&&!sc.ended){error.textContent='Choose active, non-dismissed batters.';return}const next=JSON.parse(JSON.stringify(sc));snapshot(next);Object.assign(next,{runs:total,wickets:w,balls,striker:a.p.value,nonStriker:b.p.value,bowler:bowler.value,pendingWicket:false,needsBatter:null,needsBowler:false,overComplete:false});next.batStats??={};next.bowlStats??={};for(const x of [a,b])next.batStats[x.p.value]={...next.batStats[x.p.value],r:Number(x.a.value),b:Number(x.b.value)};next.bowlStats[bowler.value]={...next.bowlStats[bowler.value],r:Number(br.value),w:Number(bw.value),b:bb};if(balls!==sc.balls)next.currentOverDeliveries=[];if(w<sc.wickets){next.dismissed=(next.dismissed||[]).slice(0,w).filter(n=>n!==next.striker&&n!==next.nonStriker);for(const n of Object.keys(next.dismissalDetails||{}))if(!next.dismissed.includes(n))delete next.dismissalDetails[n];}next.allOut=w>=limit;next.targetReached=!!(next.inningsNumber===2&&next.target&&total>=next.target);next.ended=next.allOut||balls>=liveData.overs*6||next.targetReached;liveData.scoring=next;if(!liveSave()){liveData.scoring=sc;error.textContent='Unable to save score.';return}airEvents=null;clearBall();liveDraw();liveDialog.close();liveMsg('Score corrected. UNDO is available.');};liveDialog.showModal();}
function compactHistory(sc){if(!Array.isArray(sc?.deliveryHistory))return;for(const h of sc.history||[]){if(Array.isArray(h.deliveryHistory)&&h.deliveryHistory.length<=sc.deliveryHistory.length&&h.deliveryHistory.every((d,i)=>JSON.stringify(d)===JSON.stringify(sc.deliveryHistory[i]))){h.deliveryCount=h.deliveryHistory.length;delete h.deliveryHistory}}}
function snapshot(sc){const {history,deliveryHistory,...state}=sc;if(Array.isArray(deliveryHistory))state.deliveryCount=deliveryHistory.length;(sc.history??=[]).push(JSON.parse(JSON.stringify(state)));}
function swapPair(sc){[sc.striker,sc.nonStriker]=[sc.nonStriker,sc.striker]}
function addPlayersFromLivePicker(team,kind,manual=false){
 const squadDialog=$('squad-dialog');
 liveDialog.close();
 const reopen=()=>{queueMicrotask(()=>{if(location.hash==='#live-match')pickLivePlayer(kind,manual);});};
 squadDialog.addEventListener('close',reopen,{once:true});
 openSquad(team,liveTournament.players?.[team]||[],filled=>{
  const records=read(),record=records.find(x=>x.id===liveRef.t);
  if(!record)return false;
  record.players??={};record.players[team]=filled;
  saveRecords(records);scheduleReport();
  liveTournament.players??={};liveTournament.players[team]=filled;queueMicrotask(autoBroadcast);
 });
}
function openPendingWagon(){if(pendingWagonIndex===null||liveDialog.open)return false;const index=pendingWagonIndex;pendingWagonIndex=null;if(graphic!=='WAGON'||!wagonEnabled)return false;openFieldGraphic('WAGON',index);return true;}
function openPendingPlayer(){if(openPendingWagon())return;const sc=liveData?.scoring;if(!sc?.started||sc.ended||liveDialog.open||location.hash!=='#live-match')return;if(livePendingWicketDraft){pickLivePlayer('batter');return}if(sc.needsBatter)pickLivePlayer('batter');else if(sc.needsBowler)pickLivePlayer('bowler');}
function cancelPendingWicket(){if(livePendingWicketDraft){livePendingWicketDraft=null;if(['PENDING','OUT','NOT OUT'].includes(graphic)){clearTimeout(graphicTimer);graphic='';graphicToken++;paintGraphicButtons();pushGraphic();}clearBall();if(liveDialog.open)liveDialog.close();liveDraw();liveMsg('Wicket delivery cancelled. Score, wickets, overs and bowler figures are unchanged.');return}const sc=liveData?.scoring;if(!sc?.pendingWicket){liveDialog.close();return}const history=sc.history||[];const previous=history.pop();if(previous){const {deliveryCount,...state}=previous;liveData.scoring={...state,history};if(Number.isInteger(deliveryCount))liveData.scoring.deliveryHistory=(sc.deliveryHistory||[]).slice(0,deliveryCount);}else{sc.pendingWicket=false;sc.needsBatter=null;}clearBall();liveSave();liveDraw();liveDialog.close();liveMsg('Wicket cancelled. The delivery and all related score data have been reverted.');}
liveDialog.addEventListener('cancel',e=>{if(liveDialog.dataset.mode==='pending-batter'&&liveData?.scoring?.needsBatter&&!livePendingWicketDraft&&!liveData.scoring.pendingWicket){e.preventDefault();return;}if(liveDialog.dataset.mode==='pending-batter'&&(livePendingWicketDraft||liveData?.scoring?.pendingWicket)){e.preventDefault();cancelPendingWicket();}});liveDialog.addEventListener('click',e=>{if(e.target===liveDialog&&liveDialog.dataset.mode==='pending-batter'&&livePendingWicketDraft)cancelPendingWicket();});
function manualPlayerChange(sc,kind,replacement,retiring,eligible){
 if(!sc?.started||sc.ended||sc.needsBatter||!replacement||replacement==='__add_player__'||!eligible.includes(replacement))return null;
 const bat=kind==='batter';if(bat&&(sc.needsBowler||![sc.striker,sc.nonStriker].includes(retiring)||[sc.striker,sc.nonStriker,...(sc.dismissed||[]),...(sc.retired||[])].includes(replacement)))return null;
 if(!bat&&replacement===sc.bowler)return null;
 const next=JSON.parse(JSON.stringify(sc));snapshot(next);
 if(bat){(next.retired??=[]).push(retiring);next[next.striker===retiring?'striker':'nonStriker']=replacement;(next.batStats??={})[replacement]??={r:0,b:0};}
 else{next.bowler=replacement;next.needsBowler=false;(next.bowlStats??={})[replacement]??={w:0,r:0,b:0};if(next.overComplete){next.currentOverDeliveries=[];next.overComplete=false;}}
 return next;
}
function updatePlayerNameConfirm(button,preview,name,finalWicket=false,blocked=false){
 const selected=!!name&&name!=='__add_player__';
 preview.textContent=selected?String(name).toUpperCase():'';
 preview.hidden=!selected;
 button.textContent='SAVE';
 button.hidden=false;
 button.disabled=blocked||(!selected&&!finalWicket);
}
function playerBowlingFigures(sc,name){
 const v=Object.hasOwn(sc.bowlStats||{},name)?sc.bowlStats[name]:{};
 const n=x=>Math.max(0,Number(x)||0),b=n(v.b),r=n(v.r);
 return [Math.floor(b/6)+'.'+b%6,String(r),String(n(v.w)),b?(r*6/b).toFixed(2):'0.00'];
}
function pickLivePlayer(kind,manual=false){
 if(!liveData?.scoring)return;
 const committed=liveData.scoring,bat=kind==='batter',draft=bat&&livePendingWicketDraft,sc=draft||committed;
 if(!sc.started||sc.ended||liveDialog.open||(manual?(!!sc.needsBatter||!!livePendingWicketDraft||(bat&&!!sc.needsBowler)):(bat?!sc.needsBatter:!sc.needsBowler||sc.needsBatter)))return;
 const team=bat?sc.batting:(sc.bowling||(sc.batting===liveData.team1?liveData.team2:liveData.team1));
 const names=livePlayersByRole(team,bat?'batter':'bowler').filter(n=>bat?![sc.striker,sc.nonStriker,...(sc.dismissed||[]),...(sc.retired||[])].includes(n):n!==sc.bowler);
 const allOut=!!draft&&(sc.balls>=liveData.overs*6||sc.wickets>=(sc.wicketLimit??Math.min(10,Math.max(1,livePlayers(sc.batting).length-1)))||(sc.inningsNumber===2&&sc.target&&sc.runs>=sc.target));
 const pendingWicket=!!draft||!!(bat&&sc.pendingWicket);const committedWicket=bat&&!manual&&!draft&&!sc.pendingWicket&&!!sc.needsBatter;const cancelPicker=()=>{if(pendingWicket)cancelPendingWicket();else if(committedWicket){liveDialog.close();undoLiveAction();}else liveDialog.close();};
 liveDialog.dataset.mode=manual?(bat?'retire-batter':'change-bowler'):(bat?'pending-batter':'pending-bowler');liveDialog.replaceChildren();
 const head=el('div','lm-head'),title=el('h2','',bat?(manual?'RETIRE BATTER':'NEW BATTER'):'SELECT BOWLER'),close=btn('×','lm-close',cancelPicker);head.append(title,close);
 const f=el('form','lm-body');
 let selectedBowler='',updateBatterConfirm=()=>{};
 const preview=el('p','lm-selected-player','');preview.hidden=true;preview.setAttribute('aria-live','polite');preview.setAttribute('aria-label','Selected player');
 const note=el('p','lm-error',names.length?'':allOut?'No replacement batter is available. Add a player below or confirm the final wicket.':'No eligible squad players. Choose + ADD PLAYER below.');
 if(!bat){
  const select=el('select','lm-next-bowler-select');
  select.add(new Option('SELECT BOWLER',''));
  for(const name of names)select.add(new Option(name,name));
  select.add(new Option('+ ADD PLAYER','__add_player__'));
  const fieldLabel=el('label','','BOWLER');
  fieldLabel.append(select);
  const stats=el('section','lm-picker-bowling-stats');stats.hidden=true;
  stats.append(el('h3','','BOWLING STATS'));
  const grid=el('div','lm-picker-stats-grid');
  const values=['OVERS','RUNS','WICKETS','ECON'].map(label=>{const cell=el('div','lm-picker-stat'),value=el('strong','','0');cell.append(el('span','',label),value);grid.append(cell);return value;});
  stats.append(grid);
  f.append(fieldLabel,preview,stats);
  function updateBowlerSelection(){
   if(select.value==='__add_player__'){
    addPlayersFromLivePicker(team,'bowler',manual);
    return;
   }
   selectedBowler=select.value;
   updatePlayerNameConfirm(confirm,preview,selectedBowler,false,false);
   stats.hidden=!selectedBowler;
   if(selectedBowler)playerBowlingFigures(sc,selectedBowler).forEach((v,i)=>values[i].textContent=v);
  }
  select.addEventListener('change',updateBowlerSelection);
  f._bowlerSelect=select;
 }else{
  const teamLabel=el('p','lm-note',String(team).toUpperCase());f.append(teamLabel);
  let dismissedSelect=null;
  if(manual){const label=el('label','','BATTER TO RETIRE'),select=el('select');for(const name of [sc.striker,sc.nonStriker].filter(Boolean))select.add(new Option(name,name));label.append(select);f.append(label);f._retireSelect=select;}
  if(draft&&draft.pendingDismissalType==='Run Out'){
   const dismissedLabel=el('label','','DISMISSED BATTER');
   dismissedSelect=el('select');dismissedSelect.add(new Option('Select dismissed batter',''));
   for(const activeName of [sc.striker,sc.nonStriker].filter(Boolean))dismissedSelect.add(new Option(activeName,activeName));
   dismissedLabel.append(dismissedSelect);f.append(dismissedLabel);
  }
  let select=el('select');select.required=!allOut;select.add(new Option('Select new batter',''));
  for(const n of names)select.add(new Option(n,n));
  select.add(new Option('+ ADD PLAYER','__add_player__'));
  const fieldLabel=el('label','','SELECT NEW BATTER');fieldLabel.append(select);f.append(fieldLabel,preview);
  select.addEventListener('change',()=>{
   if(select.value==='__add_player__'){addPlayersFromLivePicker(team,'batter',manual);return;}
   updateBatterConfirm();
   if(committedWicket&&select.value&&!confirm.disabled)f.requestSubmit();
  });
  updateBatterConfirm=()=>updatePlayerNameConfirm(confirm,preview,select.value,allOut,!!(dismissedSelect&&!dismissedSelect.value));
  if(dismissedSelect)dismissedSelect.addEventListener('change',updateBatterConfirm);
  f._playerSelect=select;f._dismissedSelect=dismissedSelect;
 }
 const actions=el('div','lm-actions'),cancel=btn(committedWicket?'UNDO WICKET':'CANCEL','lm-cancel',cancelPicker),confirm=el('button','lm-confirm','SAVE');confirm.type='submit';actions.append(cancel,confirm);
 if(draft){const decisions=el('div','lm-actions');for(const [label,value] of [['D-PENDING','PENDING'],['OUT','OUT'],['NOT OUT','NOT OUT']]){const control=btn(label,'lm-decision',()=>selectGraphic(value));control.dataset.graphic=value;decisions.append(control);}f.append(decisions);}f.append(note,actions);liveDialog.append(head,f);
 if(bat)updateBatterConfirm();else updatePlayerNameConfirm(confirm,preview,'',false,false);
 f.onsubmit=e=>{
  e.preventDefault();
  if(confirm.disabled||confirm.hidden)return;
  if(manual){
   const replacement=bat?f._playerSelect?.value:f._bowlerSelect?.value;
   const previous=liveData.scoring;
   const next=manualPlayerChange(previous,kind,replacement,f._retireSelect?.value,names);
   if(!next)return;
   liveData.scoring=next;
   if(!liveSave()){liveData.scoring=previous;return;}
   if(!bat)cueBowler(next);liveDraw();liveDialog.close();liveMsg(bat?'Batter retired. New batter selected.':'Bowler updated.');queueMicrotask(openPendingPlayer);return;
  }
  if(bat&&draft){
   const select=f._playerSelect,dismissedSelect=f._dismissedSelect;
   if(dismissedSelect&&!dismissedSelect.value)return;
   if(!allOut&&!select?.value)return;
   // Keep the wicket and replacement batter provisional until SAVE.
   const committedDraft=JSON.parse(JSON.stringify(draft));
   if(committedDraft.pendingDismissalType==='Run Out'){
    const dismissed=dismissedSelect.value;
    committedDraft.dismissed??=[];committedDraft.dismissed.push(dismissed);(committedDraft.dismissalDetails??={})[dismissed]='Run Out';
    committedDraft.needsBatter=committedDraft.striker===dismissed?'striker':'nonStriker';
    committedDraft.pendingDismissalType=null;
   }
   if(select?.value)committedDraft[committedDraft.needsBatter||'striker']=select.value;
   committedDraft.needsBatter=null;committedDraft.pendingWicket=false;
   const maxWickets=committedDraft.wicketLimit??Math.min(10,Math.max(1,livePlayers(committedDraft.batting).length-1));committedDraft.allOut=committedDraft.wickets>=maxWickets;
   if(committedDraft.balls>=liveData.overs*6||committedDraft.wickets>=maxWickets||(committedDraft.inningsNumber===2&&committedDraft.target&&committedDraft.runs>=committedDraft.target)){committedDraft.ended=true;committedDraft.targetReached=!!(committedDraft.inningsNumber===2&&committedDraft.target&&committedDraft.runs>=committedDraft.target);committedDraft.needsBowler=false;committedDraft.needsBatter=null;}
   const previousScoring=liveData.scoring;liveData.scoring=committedDraft;
   if(!liveSave()){liveData.scoring=previousScoring;return;}
   livePendingWicketDraft=null;
   if(typeof graphic!=='undefined'&&['PENDING','OUT','NOT OUT'].includes(graphic)){clearTimeout(graphicTimer);graphic='';graphicToken++;paintGraphicButtons();}
   cueDelivery(previousScoring,committedDraft);liveDraw();liveDialog.close();liveMsg(committedDraft.ended?'Wicket confirmed. Innings complete.':'Wicket confirmed. New batter added.');queueMicrotask(openPendingPlayer);return;
  }
  if(bat){
   const select=f._playerSelect;if(!select?.value)return;
   sc[sc.needsBatter||'striker']=select.value;sc.needsBatter=null;sc.pendingWicket=false;
  }else{
   selectedBowler=f._bowlerSelect?.value||'';
   if(!selectedBowler)return;
   sc.bowler=selectedBowler;sc.needsBowler=false;
   if(sc.overComplete){sc.currentOverDeliveries=[];sc.overComplete=false}
  }
  if(!liveSave())return;
  if(!bat)cueBowler(sc);liveDraw();liveDialog.close();liveMsg(sc.needsBowler?'Over complete. Select next bowler.':'Player updated.');queueMicrotask(openPendingPlayer);
 };
 liveDialog.showModal();
}
function applyLiveDelivery(sc,{n,legal,extra,wide,nb,bye,lb,w,dismissalType='Bowled'}){
 if(!sc.started||sc.ended)throw Error('Start the innings before recording a delivery.');
 if(sc.overComplete){sc.currentOverDeliveries=[];sc.overComplete=false}
 sc.batStats??={};sc.bowlStats??={};sc.dismissed??=[];
 const batter=sc.batStats[sc.striker]??={r:0,b:0},bowler=sc.bowlStats[sc.bowler]??={w:0,r:0,b:0};
 sc.runs+=n+extra;if(!wide&&!bye&&!lb)batter.r+=n;if(!wide)batter.b++;if(!bye&&!lb)bowler.r+=n+extra;
 if(legal){sc.balls++;bowler.b++}
 if(!wide&&!bye&&!lb){if(n===4)sc.fours=(sc.fours||0)+1;if(n===6)sc.sixes=(sc.sixes||0)+1;}
 if(w){
  sc.wickets++;sc.pendingWicket=true;
  if(dismissalType==='Run Out'){sc.pendingDismissalType='Run Out';sc.needsBatter='striker';}
  else{bowler.w++;(sc.dismissalDetails??={})[sc.striker]=dismissalType;sc.dismissed.push(sc.striker);sc.pendingDismissalType=null;sc.dismissedBatter=sc.striker;}
 }
 const wasFreeHit=!!sc.freeHit;sc.freeHit=nb||(!legal&&wasFreeHit);
 const delivery={batter:sc.striker,boundary:!wide&&!bye&&!lb&&[4,6].includes(n)?n:0,freeHit:wasFreeHit,noBall:nb,runs:n+extra,label:w?'W':wide?'Wd'+(n?'+'+n:''):nb?'Nb'+(n?'+'+n:''):bye?n+'B':lb?n+'LB':String(n),legal};
 (sc.deliveryHistory??=[]).push(delivery);(sc.currentOverDeliveries??=[]).push(delivery);
 if(n%2)swapPair(sc);
 if(legal&&sc.balls%6===0){swapPair(sc);sc.overComplete=true;sc.needsBowler=true;}
 if(w&&dismissalType!=='Run Out'){
  sc.needsBatter=sc.striker===sc.dismissedBatter?'striker':'nonStriker';
 }
 if(!w&&(sc.balls>=liveData.overs*6||sc.wickets>=(sc.wicketLimit??Math.min(10,Math.max(1,livePlayers(sc.batting).length-1))))){sc.ended=true;sc.allOut=sc.wickets>=(sc.wicketLimit??Math.min(10,Math.max(1,livePlayers(sc.batting).length-1)));sc.needsBowler=false;sc.needsBatter=null;sc.pendingWicket=false}
 if(!w&&sc.inningsNumber===2&&sc.target&&sc.runs>=sc.target){sc.ended=true;sc.targetReached=true;sc.needsBowler=false;sc.needsBatter=null;sc.pendingWicket=false;}
}
function recordLiveBall(){
 const sc=liveData?.scoring;if(!sc?.started||sc.ended||sc.needsBatter||sc.needsBowler||livePendingWicketDraft)return;
 const extras=[...$('live-extras').querySelectorAll('input:checked')].map(x=>x.value),w=extras.includes('Wicket'),wide=extras.includes('Wide'),nb=extras.includes('No Ball'),bye=extras.includes('Bye'),lb=extras.includes('Leg Byes'),type=$('live-extras').querySelector('select').value;
 if([wide,nb,bye,lb].filter(Boolean).length>1){liveMsg('Select only one extra type.');return}
 if(w&&sc.freeHit&&type!=='Run Out'){liveMsg('Free hit: only Run Out is supported as a dismissal.');return}
 if(w&&(wide||nb)&&type!=='Run Out'&&!(wide&&type==='Stumped')){liveMsg('Invalid dismissal for this delivery.');return}
 if(liveRun===null&&!extras.length){liveMsg('Select runs or an extra first.');return}
 const n=liveRun??0,legal=!wide&&!nb,extra=wide||nb?1:0;
 if(w&&n>0&&type!=='Run Out'){liveMsg('Runs with this dismissal are not supported. Use Run Out to record completed runs with a wicket.');return}
 if(w){
  const draft=JSON.parse(JSON.stringify(sc));snapshot(draft);applyLiveDelivery(draft,{n,legal,extra,wide,nb,bye,lb,w:true,dismissalType:type});
  if(type==='Run Out'){const dismissed=$('live-runout-end').value==='nonStriker'?sc.nonStriker:sc.striker;draft.dismissed.push(dismissed);(draft.dismissalDetails??={})[dismissed]='Run Out';draft.dismissedBatter=dismissed;draft.needsBatter=draft.striker===dismissed?'striker':'nonStriker';draft.pendingDismissalType=null;}
  draft.pendingWicket=false;draft.allOut=draft.wickets>=(draft.wicketLimit??Math.min(10,Math.max(1,livePlayers(draft.batting).length-1)));draft.targetReached=!!(draft.inningsNumber===2&&draft.target&&draft.runs>=draft.target);draft.ended=draft.allOut||draft.balls>=liveData.overs*6||draft.targetReached;if(draft.ended){draft.needsBatter=null;draft.needsBowler=false;}
  liveData.scoring=draft;if(!liveSave()){liveData.scoring=sc;return;}clearBall();cueDelivery(sc,draft);liveDraw();liveMsg(draft.ended?'Wicket recorded. Innings complete.':'Wicket recorded. Select next batter.');openPendingPlayer();return;
 }
 snapshot(sc);applyLiveDelivery(sc,{n,legal,extra,wide,nb,bye,lb,w:false});clearBall();const {deliveryCount,...previous}=sc.history.at(-1);const before={...previous,deliveryHistory:(sc.deliveryHistory||[]).slice(0,deliveryCount)};if(!liveSave()){liveData.scoring={...before,history:sc.history.slice(0,-1)};liveDraw();return}cueDelivery(before,sc);liveDraw();liveMsg(sc.ended?'Innings complete.':sc.needsBowler?'Over complete. Select next bowler.':'Delivery recorded.');openPendingPlayer();
}
const secondary=$('live-secondary-actions').children;let automatic=true,customText='',textScroll=false,ballSpeed=null,speedShown=false,wagonEnabled=false,logoKey='',uploadedLogoKey='',adKey='',mediaPlay=null;
secondary[0].onclick=()=>pickLivePlayer('batter',true);secondary[1].onclick=()=>{if(!liveData?.scoring)return;pickLivePlayer('bowler',!liveData.scoring.needsBowler)};secondary[2].disabled=false;secondary[2].onclick=undoLiveAction;secondary[3].disabled=false;secondary[3].setAttribute('aria-pressed',String(automatic));secondary[3].onclick=()=>{automatic=!automatic;try{if(liveRef)sessionStorage.setItem('cricoverlay.auto.'+overlayKey(),String(automatic))}catch{}secondary[3].setAttribute('aria-pressed',String(automatic));if(!automatic)airEvents=null;paintGraphicButtons();liveMsg(automatic?'Automatic graphics ON.':'Automatic graphics OFF.');pushGraphic()};
function undoLiveAction(){
 const sc=liveData?.scoring;if(!sc)return;
 if(livePendingWicketDraft){cancelPendingWicket();return;}
 const h=sc.history;if(!h?.length){liveMsg('No action to undo in this innings.');return;}
 const previousEvents=airEvents;airEvents=null;
 const {deliveryCount,...previous}=h.at(-1);liveData.scoring={...previous,history:h.slice(0,-1)};if(Number.isInteger(deliveryCount))liveData.scoring.deliveryHistory=(sc.deliveryHistory||[]).slice(0,deliveryCount);
 if(!liveSave()){liveData.scoring=sc;airEvents=previousEvents;return;}
 clearBall();liveSetup();liveDraw();liveMsg('Last action undone.');queueMicrotask(openPendingPlayer);
}
let airEvents=null,pendingWagonIndex=null;
function cueDelivery(before,after){
 // Retain selected speed until operator disables it.
 if(ballSpeed) speedShown=true;
 if(wagonEnabled&&graphic==='WAGON'&&[4,6].includes(after.deliveryHistory?.at(-1)?.boundary)){pendingWagonIndex=after.deliveryHistory.length-1;if(!liveDialog.open)openPendingWagon();}
 if(!automatic||(graphic&&graphic!=='WAGON'&&!scoreboardInfoLabels.has(graphic))||customText||displayHidden)return;const cards=deliveryCards(before,after).filter(c=>graphic!=='WAGON'||c.title!=='DELIVERY');
 if(cards.length)airEvents=queueDeliveryCards(airEvents,cards,Date.now());
}
function cueBowler(sc){if(!automatic||(graphic&&graphic!=='WAGON'&&!scoreboardInfoLabels.has(graphic))||customText||displayHidden)return;const card=bowlerStatsCard(sc);if(card)airEvents=queueDeliveryCards(airEvents,[card],Date.now());}
function overlayKey(){return 'cricoverlay.overlay.v1.'+liveRef.t+'.'+liveRef.s+'.'+liveRef.m;}
let graphic='',graphicToken=0,graphicTimer=0,displayHidden=false,scoreVisible=true;let manualCards={};const manualFields={'PLAYER POSITION':['Position 1','Position 2','Position 3','Position 4','Position 5','Position 6','Position 7','Position 8','Position 9','Position 10','Position 11'],'P1':['Over range','Fielding restriction'],'P2':['Over range','Fielding restriction'],'P3':['Over range','Fielding restriction'],'WAGON':['Straight','Long off','Cover','Point','Third man','Fine leg','Square leg','Midwicket']};const eventGraphics=new Set(['FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION','FREE HIT','PENDING','OUT','NOT OUT','HAT-TRICK BALL']);
const replacementGraphics=new Set(['BATT SUMMARY','BATT SUMMARY 2','BOWL SUMMARY','BOWL SUMMARY 2','MATCH SUMMARY','TEAM VS TEAM','PHO-TEAM 1','PHO-TEAM 2','2 TEAM XI','LAST WICKET','TOP RUN SCORER','TOP WICKET TAKER','PARTNERSHIP','MILESTONE','BOWLER STATS','BATTING STATS','TARGET','NEED RUN','TOUR BOUNDARIES','WEATHER','POINT TABLE','BAR','LINE']);
const preInningsGraphics=new Set(['MATCH SUMMARY','SQUAD','TEAM VS TEAM','THIS STAGE','TOUR NAME','TOSS','TOURNAMENT SIX','TOURNAMENT FOUR','Tournament stats','WEATHER','POINT TABLE','PLAYER POSITION','PHO-TEAM 1','PHO-TEAM 2','2 TEAM XI','TOUR BOUNDARIES','TOP RUN SCORER','TOP WICKET TAKER']);
function graphicAllowed(label){if(['P1','P2','P3'].includes(label))return false;const sc=liveData?.scoring;if(label==='STRIKE BATTER'||label==='NON STRIKE BATTER')return !!sc?.started&&!!sc[label==='STRIKE BATTER'?'striker':'nonStriker'];if(label==='RR')return !!sc?.started&&Number(sc.inningsNumber)===2&&!!sc.target;if(label==='BOWLER STATS')return !!sc?.started&&!!sc.bowler;if(label==='PARTNERSHIP')return !!sc?.started&&!!sc.striker&&!!sc.nonStriker&&!sc.needsBatter&&![...(sc.dismissed||[]),...(sc.retired||[])].some(name=>name===sc.striker||name===sc.nonStriker);if(label==='NEED RUN')return !!sc&&Number(sc.inningsNumber)===2&&!!(sc.started||sc.ended);if(label==='TARGET')return !!sc&&(Number(sc.inningsNumber)===2||!!sc.ended);if(label==='LAST WICKET')return !!sc?.started&&!!sc.dismissed?.length;if(['BATT SUMMARY 2','BOWL SUMMARY 2'].includes(label))return !!sc&&Number(sc.inningsNumber)===2&&!!(sc.started||sc.ended);if(['BATT SUMMARY','BOWL SUMMARY'].includes(label))return !!sc&&(Number(sc.inningsNumber)===2?!!liveData.innings?.[0]:!!(sc.started||sc.ended));return !!sc&&(label!=='TOSS'||!!(sc.winner&&sc.decision))&&(sc.started===true||preInningsGraphics.has(label))}
function refreshGraphicAvailability(){for(const b of document.querySelectorAll('#live-match-page button[data-graphic], .lm-decision[data-graphic]'))b.disabled=!graphicAllowed(b.dataset.graphic);if(graphic&&!graphicAllowed(graphic))graphic='';paintGraphicButtons()}
const supportedGraphics=new Set(['TIMELINE','PROJECTED SCORE','OPENING','SQUAD','MATCH SUMMARY','BATT SUMMARY','BOWL SUMMARY','BATT SUMMARY 2','BOWL SUMMARY 2','NEW BATTER PROFILE','NEW BOWLER PROFILE','FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION','TEAM VS TEAM','NON STRIKE BATTER','STRIKE BATTER','LAST WICKET','NEED RUN','PARTNERSHIP','PARTNERSHIP 2','TOURNAMENT SIX','TOURNAMENT FOUR','Tournament stats','THIS STAGE','INNINGS SIX','INNINGS FOUR','CRR','RR','EXTRA','TARGET','TARGET 2','TOSS','TOUR NAME','SCORE','FREE HIT','PENDING','HAT-TRICK BALL','OUT','NOT OUT','LINE','BAR',...Object.keys(manualFields),'This Match Stats','Top Run','Top Wicket']);
const aliases={'TOSS WINNER':'TOSS','BATT SUMMARY 1':'BATT SUMMARY','BOWL SUMMARY 1':'BOWL SUMMARY','NON STRIKE BATTER':'NON STRIKE BATTER','D-PENDING':'PENDING','FREE HIT BALL':'FREE HIT','WORM CHART':'LINE','MANHATTAN CHART':'BAR','EXTRAS':'EXTRA','POINTS TABLE':'POINT TABLE'};for(const label of ['PHO-TEAM 1','PHO-TEAM 2','2 TEAM XI','FOW','TOUR BOUNDARIES','TOP RUN SCORER','TOP WICKET TAKER','WINFIRE','BOWLER STATS','WEATHER','POINT TABLE'])supportedGraphics.add(label);
function matchupData(t,m){const photo=team=>{const captain=(t.players?.[team]||[]).find(p=>p&&typeof p==='object'&&p.flags?.includes('C'));return captain&&typeof captain.photo==='string'&&captain.photo.length<=16000&&squadPhotoPattern.test(captain.photo)?captain.photo:''};const sc=m.scoring||{};return {tournamentName:t.name||'',team1Name:m.team1||'',team2Name:m.team2||'',team1Photo:photo(m.team1),team2Photo:photo(m.team2),tossWinner:sc.winner||'',tossDecision:sc.decision||''}}
function photoXIData(t,m,label,stageIndex){const stages=allStages(t),stage=stages[stageIndex],matches=stages.flatMap(st=>st.matches||[]),index=matches.findIndex(x=>x.id===m.id),team=label==='PHO-TEAM 1'?m.team1:m.team2;return {teamName:team||'',tournamentName:t.name||'',stage:m.type||stage?.stage||'',matchNumber:m.matchNumber||(index>=0?index+1:''),venue:t.location||'',players:(t.players?.[team]||[]).map(p=>({name:typeof p==='string'?p:p?.name||'',photo:typeof p?.photo==='string'&&p.photo.length<=16000&&squadPhotoPattern.test(p.photo)?p.photo:''})).filter(p=>p.name.trim()).slice(0,11)}}
function bothXIData(t,m,stageIndex){const stage=allStages(t)[stageIndex];const names=team=>(t.players?.[team]||[]).map(p=>typeof p==='string'?p:p?.name||'').map(n=>n.trim()).filter(Boolean).slice(0,11);return {tournamentName:t.name||'',venue:t.location||'',stage:m.type||stage?.stage||'',team1Name:m.team1||'',team2Name:m.team2||'',team1Players:names(m.team1),team2Players:names(m.team2),overs:m.overs??''}}
function matchSummaryData(t,m,stageIndex){
 const sc=m.scoring||{},second=Number(sc.inningsNumber||1)===2,first=second?(m.innings?.[0]||{}):sc;
 const firstTeam=first.batting||(sc.winner&&sc.decision?(sc.decision.toLowerCase()==='bat'?sc.winner:(sc.winner===m.team1?m.team2:m.team1)):m.team1)||'';
 const secondTeam=firstTeam===m.team1?m.team2:m.team1;
 const n=v=>Number(v)||0,over=v=>Math.floor(n(v)/6)+'.'+n(v)%6;
 function pack(x,team){const started=!!(x.started||x.ended||n(x.balls)||n(x.runs)||n(x.wickets));const bat={...(x.batStats||{})};if(started)for(const name of [x.striker,x.nonStriker].filter(Boolean))bat[name]??={r:0,b:0};const bowl={...(x.bowlStats||{})};if(started&&x.bowler)bowl[x.bowler]??={w:0,r:0,b:0};return {teamName:x.batting||team||'',runs:n(x.runs),wickets:n(x.wickets),overs:over(x.balls),started,completed:!!x.ended,batting:Object.entries(bat).map(([name,v])=>({name,runs:n(v.r),balls:n(v.b),notOut:!(x.dismissed||[]).includes(name)&&!(x.retired||[]).includes(name)})),bowling:Object.entries(bowl).map(([name,v])=>({name,wickets:n(v.w),runsConceded:n(v.r),ballsBowled:n(v.b),overs:over(v.b)}))}}
 const innings=[pack(first,firstTeam),pack(second?sc:{},secondTeam)],target=second?n(sc.target)||n(first.runs)+1:null;
 let result='',footerText='';if(second&&sc.ended){const max=Math.min(10,Math.max(1,(t.players?.[innings[1].teamName]||[]).filter(p=>typeof p==='string'?p:p?.name).length-1));result=n(sc.runs)>=target?innings[1].teamName+' WON BY '+Math.max(0,(t.players?.[innings[1].teamName]?.length?max:10)-n(sc.wickets))+' WICKETS':n(sc.runs)===target-1?'MATCH TIED':innings[0].teamName+' WON BY '+Math.max(0,target-1-n(sc.runs))+' RUNS';}else if(second&&!innings[1].started)footerText='TARGET: '+target+' RUNS';else if(!second&&first.ended)footerText='FIRST INNINGS COMPLETE';
 return {tournamentName:t.name||'',stage:m.type||allStages(t)[stageIndex]?.stage||'',activeInnings:second&&innings[1].started?2:innings[0].started?1:0,target,result,footerText,status:'',innings};
}
function battingSummaryData(t,m,stageIndex,displayInnings){
 const base=matchSummaryData(t,m,stageIndex),sc=m.scoring||{},second=Number(sc.inningsNumber)===2;
 const n=v=>Number(v)||0;
 function pack(x,meta){
  const stats=x.batStats||{},names=new Set(),boundaries={};
  const states=[...(x.history||[]),x];
  for(let i=0;i<states.length;i++){const a=states[i];if(a.started)for(const name of [a.striker,a.nonStriker])if(name)names.add(name);for(const name of Object.keys(a.batStats||{}))names.add(name);if(i){const prev=states[i-1].batStats||{};for(const [name,v] of Object.entries(a.batStats||{})){const delta=n(v.r)-n(prev[name]?.r);if(delta===4||delta===6){const b=boundaries[name]??={fours:0,sixes:0};b[delta===4?'fours':'sixes']++;}}}}
  for(const name of [...(x.dismissed||[]),...(x.retired||[])])names.add(name);
  const batting=[...names].map(name=>{const v=stats[name]||{},out=(x.dismissed||[]).includes(name),retired=(x.retired||[]).includes(name);return {name,runs:n(v.r),balls:n(v.b),fours:n(v.fours??boundaries[name]?.fours),sixes:n(v.sixes??boundaries[name]?.sixes),entered:true,notOut:!out&&!retired,dismissal:out?(x.dismissalDetails?.[name]||'OUT'):retired?'RETIRED':'NOT OUT'}});
  return {...meta,batting,legalBalls:n(x.balls),extras:Math.max(0,n(x.runs)-Object.values(stats).reduce((sum,v)=>sum+n(v.r),0)),striker:null,nonStriker:null};
 }
 return {tournamentName:base.tournamentName,stage:base.stage,activeInnings:base.activeInnings,displayInnings,innings:[pack(second?(m.innings?.[0]||{}):sc,base.innings[0]),pack(second?sc:{},base.innings[1])]};
}
function bowlingSummaryData(t,m,stageIndex,displayInnings){
 const base=matchSummaryData(t,m,stageIndex),sc=m.scoring||{},second=Number(sc.inningsNumber)===2,n=v=>Number(v)||0;
 function pack(x,meta){
  const team=x.bowling||(meta.teamName===m.team1?m.team2:m.team1)||'',stats=x.bowlStats||{},names=new Set(),maidens={},boundaries=new Map();
  for(const a of [...(x.history||[]),x]){if(a.started&&a.bowler)names.add(a.bowler);for(const name of Object.keys(a.bowlStats||{}))names.add(name);const b=n(a.balls);if(b%6===0&&!boundaries.has(b))boundaries.set(b,a);}
  for(const [b,end] of boundaries){if(!b)continue;const start=boundaries.get(b-6);if(!start)continue;for(const [name,v] of Object.entries(end.bowlStats||{})){const before=start.bowlStats?.[name]||{};if(n(v.b)-n(before.b)===6&&n(v.r)-n(before.r)===0)maidens[name]=(maidens[name]||0)+1;}}
  const bowling=[...names].map(name=>{const v=stats[name]||{},legalBalls=n(v.b),runsConceded=n(v.r);return {name,legalBalls,runsConceded,wickets:n(v.w),maidens:n(v.maidens??v.m??maidens[name]),economy:legalBalls?runsConceded*6/legalBalls:0,entered:true}});
  return {teamName:team,bowlingTeamName:team,runs:meta.runs,wickets:meta.wickets,overs:meta.overs,legalBalls:n(x.balls),bowling,currentBowler:null};
 }
 return {tournamentName:base.tournamentName,stage:base.stage,activeInnings:base.activeInnings,displayInnings,innings:[pack(second?(m.innings?.[0]||{}):sc,base.innings[0]),pack(second?sc:{},base.innings[1])]};
}
// A group is represented by its stage record; match type can override stage type.
function leaderData(t,m,stageIndex,bat){
 const stage=allStages(t)[stageIndex],isGroup=x=>String(x.type||stage?.stage||'').trim().toUpperCase()==='GROUP STAGE';
 const matches=isGroup(m)?[...(stage?.matches||[]).filter(x=>x.id!==m.id&&isGroup(x)),m]:[m];
 const totals=new Map();const num=v=>Math.max(0,Number(v)||0);
 for(const match of matches){
  const innings=new Map();for(const [i,inn] of (match.innings||[]).entries())if(inn)innings.set(Number(inn.inningsNumber)||i+1,inn);
  if(match.scoring)innings.set(Number(match.scoring.inningsNumber)||1,match.scoring);
  for(const inn of innings.values()){
   const team=bat?inn.batting:inn.bowling;if(!team)continue;
   const boundaries={},maidens={},overEnds=new Map(),states=[...(inn.history||[]),inn];
   for(let i=0;i<states.length;i++){
    const a=states[i],balls=num(a.balls);if(balls%6===0&&!overEnds.has(balls))overEnds.set(balls,a);
    if(bat&&i)for(const [name,v] of Object.entries(a.batStats||{})){const delta=num(v.r)-num(states[i-1].batStats?.[name]?.r);if(delta===4||delta===6){const count=boundaries[name]??={fours:0,sixes:0};count[delta===4?'fours':'sixes']++;}}
   }
   if(!bat)for(const [balls,end] of overEnds){const start=overEnds.get(balls-6);if(!start)continue;for(const [name,v] of Object.entries(end.bowlStats||{})){const before=start.bowlStats?.[name]||{};if(num(v.b)-num(before.b)===6&&num(v.r)-num(before.r)===0)maidens[name]=(maidens[name]||0)+1;}}
   for(const [name,v] of Object.entries((bat?inn.batStats:inn.bowlStats)||{})){
    const key=JSON.stringify([team,name]);const total=totals.get(key)||{name,team,r:0,b:0,w:0,fours:0,sixes:0,maidens:0};
    total.r+=num(v.r);total.b+=num(v.b);total.w+=num(v.w);if(bat){total.fours+=num(v.fours??boundaries[name]?.fours);total.sixes+=num(v.sixes??boundaries[name]?.sixes)}else total.maidens+=num(v.maidens??v.m??maidens[name]);totals.set(key,total);
   }
  }
 }
 return [...totals.values()].filter(x=>bat?x.r>0:x.w>0).sort((a,b)=> (bat?b.r-a.r||a.b-b.b:b.w-a.w||a.r-b.r||a.b-b.b)||a.name.localeCompare(b.name)||a.team.localeCompare(b.team))[0]||null;
}
function targetCardData(t,m,stageIndex){
 const sc=m.scoring||{},second=Number(sc.inningsNumber)===2,first=second?(m.innings?.[0]||{}):sc;
 const firstName=first.batting||(second?(sc.batting===m.team1?m.team2:m.team1):m.team1),chaseName=firstName===m.team1?m.team2:m.team1;
 const n=v=>Math.max(0,Number(v)||0),pack=(name,x)=>({name,score:n(x.runs),wickets:n(x.wickets),overs:Math.floor(n(x.balls)/6)+'.'+n(x.balls)%6});
 const firstTeam=pack(firstName,first),chaseTeam=pack(chaseName,second?sc:{}),target=n(sc.target)||n(first.runs)+1;
 const result=second&&sc.ended?(n(sc.runs)>=target?chaseName+' HAVE WON THE MATCH':n(sc.runs)===target-1?'MATCH TIED':firstName+' WON BY '+(target-1-n(sc.runs))+' RUNS'):'';
 return {tournamentName:t.name||'',venue:t.location||'',stage:m.type||allStages(t)[stageIndex]?.stage||'',maxOvers:n(m.overs),innings:second||first.ended?2:1,firstInningsTeam:firstName,teamA:firstName===m.team1?firstTeam:chaseTeam,teamB:firstName===m.team1?chaseTeam:firstTeam,target:second||first.ended?target:0,result};
}
function partnershipCardData(sc){
 const n=v=>Math.max(0,Number(v)||0),a=sc.striker,b=sc.nonStriker;
 const same=x=>n(x.wickets)===n(sc.wickets)&&(x.retired||[]).length===(sc.retired||[]).length&&((x.striker===a&&x.nonStriker===b)||(x.striker===b&&x.nonStriker===a));
 let base=sc;const history=sc.history||[];
 for(let i=history.length-1;i>=0;i--){if(!same(history[i]))break;base=history[i];}
 const delta=(x,y)=>Math.max(0,n(x)-n(y)),contribution=(name,key)=>delta(sc.batStats?.[name]?.[key],base.batStats?.[name]?.[key]);
 return {teamName:sc.batting||'',innings:n(sc.inningsNumber)||1,batter1Name:a,batter2Name:b,batter1Runs:contribution(a,'r'),batter1Balls:contribution(a,'b'),batter2Runs:contribution(b,'r'),batter2Balls:contribution(b,'b'),partnershipRuns:delta(sc.runs,base.runs),partnershipBalls:delta(sc.balls,base.balls)};
}
function wormChartData(t,m,stageIndex){
 const sc=m.scoring||{},second=Number(sc.inningsNumber)===2,first=second?(m.innings?.[0]||{}):sc;
 const n=v=>Math.max(0,Number(v)||0),pack=(name,x)=>{
  const score=n(x.runs),balls=n(x.balls),wickets=n(x.wickets),deliveries=x.deliveryHistory||[];
  const progress=[],wicketEvents=[];let total=0,legal=0,w=0;
  const complete=deliveries.every(d=>typeof d.runs==='number'&&typeof d.legal==='boolean')&&deliveries.reduce((a,d)=>a+d.runs,0)===score&&deliveries.filter(d=>d.legal).length===balls&&deliveries.filter(d=>d.label==='W').length===wickets;
  const point=(b,r)=>{const last=progress.at(-1);if(last?.balls===b)last.runs=r;else progress.push({balls:b,runs:r})};
  const wicket=(b,r)=>wicketEvents.push({balls:b,runs:r,over:Math.max(1,Math.ceil(b/6)),ball:b?((b-1)%6)+1:0});
  if(complete){for(const d of deliveries){total+=d.runs;if(d.legal)legal++;if(d.label==='W')wicket(legal,total);if(d.legal&&legal%6===0)point(legal,total)}if(deliveries.length)point(balls,score)}
  else{for(const h of [...(x.history||[]),x]){const b=n(h.balls),r=n(h.runs),next=n(h.wickets);if(b<=balls&&r<=score){if(b%6===0||h===x)point(b,r);if(next===w+1)wicket(b,r);w=next}}}
  return {name,score,wickets,overs:Math.floor(balls/6)+'.'+balls%6,progress,wicketEvents,historyIncomplete:!complete};
 };
 const firstName=first.batting||(second?(sc.batting===m.team1?m.team2:m.team1):m.team1),other=firstName===m.team1?m.team2:m.team1;
 return {tournamentName:t.name||'',venue:t.location||'',stage:m.type||allStages(t)[stageIndex]?.stage||'',maxOvers:n(m.overs),innings:second?2:1,activeTeam:sc.batting||firstName,teamA:pack(firstName,first),teamB:pack(other,second?sc:{})};
}
function manhattanChartData(t,m,stageIndex){
 const base=wormChartData(t,m,stageIndex),sc=m.scoring||{},first=base.innings===2?(m.innings?.[0]||{}):sc;
 function pack(team,x){
  const overRuns=[],wicketEvents=[];let legal=0,total=0;
  if(!team.historyIncomplete){
   for(const d of x.deliveryHistory||[]){const i=Math.floor(legal/6);overRuns[i]=(overRuns[i]||0)+d.runs;total+=d.runs;if(d.legal)legal++;if(d.label==='W')wicketEvents.push({over:i+1,ball:legal-i*6,overRuns:overRuns[i],cumulativeRuns:total});}
  }else{
   let prev={balls:0,runs:0};for(const point of team.progress){const i=Math.max(0,Math.ceil(point.balls/6)-1);if(point.balls===0){if(point.runs)overRuns[0]=point.runs;continue;}if(prev.balls===i*6)overRuns[i]=point.runs-prev.runs;prev=point;}
   for(const w of team.wicketEvents){const i=Math.max(0,Math.ceil(w.balls/6)-1);wicketEvents.push({over:i+1,ball:w.balls-i*6,cumulativeRuns:w.runs});}
  }
  return {...team,overRuns:Array.from(overRuns,v=>v??null),wicketEvents};
 }
 return {...base,teamA:pack(base.teamA,first),teamB:pack(base.teamB,base.innings===2?sc:{})};
}
const scoreboardInfoLabels=new Set(['CRR','RR','EXTRA','INNINGS FOUR','INNINGS SIX','TIMELINE','PROJECTED SCORE','THIS STAGE','PARTNERSHIP 2','TARGET 2']);
function tournamentBoundaries(t,m){
 const matches=new Map();for(const stage of allStages(t))for(const match of stage.matches||[])matches.set(match.id,match);
 matches.set(m.id,m);let fours=0,sixes=0;
 for(const match of matches.values()){
  const innings=new Map();for(const [i,inn] of (match.innings||[]).entries())if(inn)innings.set(Number(inn.inningsNumber)||i+1,inn);
  if(match.scoring)innings.set(Number(match.scoring.inningsNumber)||1,match.scoring);
  for(const inn of innings.values()){fours+=Number(inn.fours)||0;sixes+=Number(inn.sixes)||0;}
 }
 return {name:t.name||'',fours,sixes,matches:matches.size};
}
function scoreboardInfo(t,m){const sc=m.scoring||{},runs=Number(sc.runs)||0,balls=Number(sc.balls)||0,left=Math.max(0,Number(m.overs)*6-balls),need=Math.max(0,Number(sc.target)-runs),extras=Math.max(0,runs-Object.values(sc.batStats||{}).reduce((sum,b)=>sum+(Number(b.r)||0),0));return {
 CRR:'CRR: '+(balls?(runs*6/balls).toFixed(2):'0.00'),RR:'RRR: '+(sc.target&&left&&!sc.ended?(need*6/left).toFixed(2):'—'),EXTRA:'EXTRAS: '+extras,TOSS:sc.winner&&sc.decision?sc.winner+' WON TOSS · ELECTED TO '+sc.decision:'TOSS YET TO TAKE PLACE','TOUR NAME':t.name||'',WINFIRE:sc.ended&&Number(sc.inningsNumber)===2?(need===0?sc.batting+' WON':runs===Number(sc.target)-1?'MATCH TIED':sc.bowling+' WON'):sc.target?'NEED '+need+' FROM '+left+' BALLS':sc.ended?'INNINGS COMPLETE':'MATCH IN PROGRESS','INNINGS FOUR':'FOURS: '+(sc.fours||0),'INNINGS SIX':'SIXES: '+(sc.sixes||0)};}
function pointsData(t,m,stageIndex){
 const stage=allStages(t)[stageIndex],group=/GROUP|LEAGUE/i.test(stage?.stage||'')?stage:allStages(t).find(x=>/GROUP|LEAGUE/i.test(x.stage||''));
 const meta={tournamentName:t.name||'',venue:t.location||''};
 if(!group)return {...meta,stage:'NO GROUP STAGE',rows:[]};
 const teams=new Map((group.teams||[]).map(name=>[name,{name,p:0,w:0,l:0,t:0,pts:0,rf:0,bf:0,ra:0,ba:0,valid:true}]));
 const seen=new Set();for(const stored of group.matches||[]){if(seen.has(stored.id))continue;seen.add(stored.id);const x=stored.id===m.id&&group===stage?m:stored;if(!/^(GROUP STAGE|LEAGUE(?: STAGE)?)$/i.test(String(x.type||group.stage).trim()))continue;const b=x.scoring,a=x.innings?.[0];if(!a||!b?.ended||Number(b.inningsNumber)!==2)continue;const first=teams.get(a.batting),second=teams.get(b.batting);if(!first||!second||first===second)continue;const max=Number(x.overs)*6;const balls=q=>(q.allOut??(Number(q.wickets)>=(q.wicketLimit??10)))?max:Number(q.balls);const ab=balls(a),bb=balls(b);for(const [r,own,opp,ob,pb] of [[first,a,b,ab,bb],[second,b,a,bb,ab]]){r.p++;r.rf+=Number(own.runs)||0;r.ra+=Number(opp.runs)||0;r.bf+=ob||0;r.ba+=pb||0;if(!ob||!pb)r.valid=false;if(Number(own.runs)>Number(opp.runs)){r.w++;r.pts+=2}else if(Number(own.runs)<Number(opp.runs))r.l++;else{r.t++;r.pts++}}}
 const rows=[...teams.values()].map(r=>({...r,nrr:r.valid&&r.bf&&r.ba?6*r.rf/r.bf-6*r.ra/r.ba:null})).sort((a,b)=>b.pts-a.pts||(b.nrr??-Infinity)-(a.nrr??-Infinity)||a.name.localeCompare(b.name));return {...meta,stage:group.stage,rows};
}
let weatherData=null,weatherRequest=0,weatherRefresh=0;
async function loadWeather(){const request=++weatherRequest,ref=liveRef,venue=String(liveTournament.location||'').trim();if(!weatherData||weatherData.temp==null)weatherData={venue,status:'LOADING WEATHER'};try{const q=new URLSearchParams({name:venue,count:'5',language:'en',format:'json'});const geo=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+q,{signal:AbortSignal.timeout(10000)});if(!geo.ok)throw Error();const results=(await geo.json()).results||[],place=results.find(x=>x.country_code==='BD')||results[0];if(!place)throw Error();const query=new URLSearchParams({latitude:place.latitude,longitude:place.longitude,current:'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',timezone:'auto'});const response=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error();const c=(await response.json()).current;if(!c)throw Error();if(request!==weatherRequest||ref!==liveRef||graphic!=='WEATHER')return;const code=c.weather_code;weatherData={venue:[place.name,place.country].filter(Boolean).join(', '),status:code===0?'CLEAR':code<=3?'CLOUDY':code<=48?'FOG':code>=95?'THUNDERSTORM':code>=71&&code<=77?'SNOW':code>=51?'RAIN / SHOWERS':'UNKNOWN',temp:c.temperature_2m,humidity:c.relative_humidity_2m,wind:c.wind_speed_10m};}catch{if(request!==weatherRequest||ref!==liveRef||graphic!=='WEATHER')return;weatherData={venue,status:'WEATHER UNAVAILABLE — CHECK LOCATION / CONNECTION'}}pushGraphic()}
function graphicData(label){if(label==='WAGON')return {title:label,kind:'wagon-3d',token:graphicToken,shots:fieldShots(liveData.scoring)};if(label==='PLAYER POSITION')return {title:label,kind:'field-position',token:graphicToken,positions:liveData.scoring.fieldPositions||[]};if(['STRIKE BATTER','NON STRIKE BATTER'].includes(label)){const sc=liveData.scoring,name=label==='STRIKE BATTER'?sc.striker:sc.nonStriker,summary=battingSummaryData(liveTournament,liveData,liveRef.s,sc.inningsNumber),stat=summary.innings[(sc.inningsNumber||1)-1].batting.find(p=>p.name===name)||{},player=(liveTournament.players?.[sc.batting]||[]).find(p=>p?.name===name);return {title:label,kind:'batter-side',token:graphicToken,rows:[],batter:{name,runs:stat.runs||0,balls:stat.balls||0,fours:stat.fours||0,sixes:stat.sixes||0,photo:player&&squadPhotoPattern.test(player.photo||'')&&player.photo.length<=16000?player.photo:''},activeInnings:sc.inningsNumber||1};}if(label==='POINT TABLE')return {title:'POINT TABLE',kind:'points-table',token:graphicToken,points:pointsData(liveTournament,liveData,liveRef.s)};if(label==='WEATHER')return {title:'WEATHER',kind:'weather-card',token:graphicToken,weather:weatherData||{venue:liveTournament.location,status:'LOADING WEATHER'}};const m=liveData,sc=m.scoring,first=m.innings?.[0],cur=sc.inningsNumber===2?sc:null;const n=(v)=>Number(v)||0,over=b=>Math.floor(n(b)/6)+'.'+n(b)%6,rate=(r,b)=>b?(r*6/b).toFixed(2):'0.00';const row=(a,b)=>[String(a),String(b)];const batter=(name)=>{const x=sc.batStats?.[name]||{};return [row(name||'Not selected',`${n(x.r)} runs · ${n(x.b)} balls`)]};const bats=x=>Object.entries(x?.batStats||{}).map(([k,v])=>row(k,`${n(v.r)} (${n(v.b)})`));const bowls=x=>Object.entries(x?.bowlStats||{}).map(([k,v])=>row(k,`${n(v.w)}-${n(v.r)} · ${over(v.b)} ov`));let rows=[],profile=null,chart=null,squads=null;if(manualFields[label]){const vals=manualCards[label]||[];if(label==='WAGON'){chart={type:'wagon',values:vals.map(Number),labels:manualFields[label]};rows=[row('Recorded directional runs',vals.reduce((a,b)=>a+Number(b),0))]}else if(label==='POINT TABLE'){rows=vals.filter(Boolean).map((v,i)=>row(i+1,v))}else if(label==='PLAYER POSITION'){rows=vals.filter(Boolean).map((v,i)=>row(i+1,v))}else rows=vals.map((v,i)=>row(manualFields[label][i],v)).filter(x=>x[1]);}switch(label){
case 'OPENING':{const initial=sc.history?.[0]||sc;rows=[...batter(initial.striker),...batter(initial.nonStriker)];break;}
case 'PHO-TEAM 1':case 'PHO-TEAM 2':return {title:label,token:graphicToken,kind:'photo-xi',rows:[],photoXI:photoXIData(liveTournament,m,label,liveRef.s)};
case '2 TEAM XI':return {title:label,token:graphicToken,kind:'both-xi',rows:[],bothXI:bothXIData(liveTournament,m,liveRef.s)};
case 'SQUAD':squads=(label==='PHO-TEAM 1'?[m.team1]:label==='PHO-TEAM 2'?[m.team2]:[m.team1,m.team2]).map(team=>({team,players:(liveTournament.players?.[team]||[]).map(p=>typeof p==='string'?p:[p.name,...(p.flags||[])].join(' · ')).filter(Boolean).slice(0,11),photos:label.startsWith('PHO-')?(liveTournament.players?.[team]||[]).slice(0,11).map(p=>typeof p==='object'&&squadPhotoPattern.test(p.photo||'')?p.photo:''):[]}));rows=[];break;
case 'MATCH SUMMARY':return {title:label,token:graphicToken,kind:'match-summary',rows:[],matchSummary:matchSummaryData(liveTournament,m,liveRef.s)};
case 'BATT SUMMARY':case 'BATT SUMMARY 2':return {title:label,token:graphicToken,kind:'batting-summary',rows:[],battingSummary:battingSummaryData(liveTournament,m,liveRef.s,label==='BATT SUMMARY 2'?2:1)};case 'BOWL SUMMARY':case 'BOWL SUMMARY 2':return {title:label,token:graphicToken,kind:'bowling-summary',rows:[],bowlingSummary:bowlingSummaryData(liveTournament,m,liveRef.s,label==='BOWL SUMMARY 2'?2:1)};
case 'NEW BATTER PROFILE':case 'STRIKE BATTER':case 'NON STRIKE BATTER':case 'NEW BOWLER PROFILE':{const bowling=label==='NEW BOWLER PROFILE',name=bowling?sc.bowler:label==='NON STRIKE BATTER'?sc.nonStriker:sc.striker,team=bowling?sc.bowling:sc.batting,player=(liveTournament.players?.[team]||[]).find(p=>(typeof p==='string'?p:p.name)===name),stat=(bowling?sc.bowlStats:sc.batStats)?.[name]||{};profile={name:name||'Not selected',team:team||'',role:typeof player==='object'?player.role||'':bowling?'Bowler':'Batter',photo:typeof player==='object'&&squadPhotoPattern.test(player.photo||'')&&player.photo.length<=16000?player.photo:''};rows=bowling?[row('Wickets',n(stat.w)),row('Runs conceded',n(stat.r)),row('Overs',over(stat.b)),row('Economy',rate(stat.r,stat.b))]:[row('Runs',n(stat.r)),row('Balls',n(stat.b)),row('Strike rate',stat.b?(n(stat.r)*100/stat.b).toFixed(2):'0.00')];break;}
case 'TEAM VS TEAM':return {title:label,token:graphicToken,kind:'matchup',rows:[],matchup:matchupData(liveTournament,m)};
case 'BOWLER STATS':return {...bowlerStatsCard(sc),token:graphicToken};
case 'LAST WICKET':return {title:label,token:graphicToken,kind:'last-wicket',rows:[],lastWicket:lastWicketData(sc)};
case 'TARGET':return {title:label,token:graphicToken,kind:'target-card',rows:[],targetCard:targetCardData(liveTournament,m,liveRef.s)};
case 'NEED RUN':return {title:label,token:graphicToken,kind:'need-run',rows:[],needRun:targetCardData(liveTournament,m,liveRef.s)};
case 'TARGET 2':case 'RR':if(sc.target){const need=Math.max(0,sc.target-sc.runs),balls=Math.max(0,m.overs*6-sc.balls);rows=[row('Target',sc.target),row('Need',`${need} runs from ${balls} balls`),row('Required rate',balls?rate(need,balls):'—')]}break;
case 'PARTNERSHIP':return {title:label,token:graphicToken,kind:'partnership',rows:[],partnership:partnershipCardData(sc)};
case 'PARTNERSHIP 2':{const hist=sc.history||[];let start=hist.findIndex(x=>x.wickets===sc.wickets);const base=sc.wickets===0?{runs:0,balls:0}:start>=0?hist[start]:sc;if(!base)break;rows=[row('Current partnership',`${Math.max(0,sc.runs-base.runs)} runs · ${Math.max(0,sc.balls-base.balls)} legal balls`),... [sc.striker,sc.nonStriker].filter(Boolean).map(name=>row(name,String(Math.max(0,n(sc.batStats?.[name]?.r)-n(base.batStats?.[name]?.r))).padStart(2,'0')+' | '+String(Math.max(0,n(sc.batStats?.[name]?.b)-n(base.batStats?.[name]?.b))).padStart(2,'0')))];break;}
case 'TOUR BOUNDARIES':return {title:label,token:graphicToken,kind:'tour-boundaries',rows:[],tourBoundaries:tournamentBoundaries(liveTournament,m)};case 'TOURNAMENT SIX':case 'TOURNAMENT FOUR':case 'Tournament stats':{const matches=allStages(liveTournament).flatMap(st=>st.matches||[]).map(x=>x.id===m.id?m:x);const innings=matches.flatMap(x=>[...(x.innings||[]),x.scoring].filter(Boolean));const fours=innings.reduce((a,x)=>a+n(x.fours),0),sixes=innings.reduce((a,x)=>a+n(x.sixes),0);rows=label==='TOUR BOUNDARIES'?[row('Fours',fours),row('Sixes',sixes)]:label==='TOURNAMENT SIX'?[row('Sixes',sixes)]:label==='TOURNAMENT FOUR'?[row('Fours',fours)]:[row('Matches created',matches.length),row('Fours',fours),row('Sixes',sixes)];break;}
case 'TIMELINE':rows=[row('Last deliveries',(sc.deliveryHistory||[]).slice(-8).map(d=>d.label).join('  ·  ')||'—')];break;
case 'PROJECTED SCORE':{const left=Math.max(0,m.overs*6-sc.balls);rows=[Number(rate(sc.runs,sc.balls)),12,14].map((r,i)=>row(i?r+' RPO':'Current rate',Math.round(sc.runs+r*left/6)));break}
case 'THIS STAGE':{
 const history=first?.deliveryHistory;
 if(sc.inningsNumber===2&&Array.isArray(history)&&history.every(d=>Number.isFinite(d.runs))){
 let balls=0,runs=0,wickets=0;
 for(const d of history){if(balls>=sc.balls)break;runs+=d.runs;if(d.label==='W')wickets++;if(d.legal)balls++}
 rows=[row(first.batting,runs+'–'+wickets),row('After',over(balls)+' overs')];
 }else rows=[row('Stage',m.type)];break}case 'INNINGS SIX':rows=[row('Sixes',n(sc.sixes))];break;case 'INNINGS FOUR':rows=[row('Fours',n(sc.fours))];break;case 'CRR':rows=[row('Current run rate',rate(sc.runs,sc.balls))];break;
case 'EXTRA':rows=[row('Extras',Math.max(0,sc.runs-Object.values(sc.batStats||{}).reduce((a,b)=>a+n(b.r),0)))];break;
case 'TOSS':rows=sc.winner?[row(sc.winner,`Won toss · elected to ${sc.decision}`)]:[];break;case 'TOUR NAME':rows=[row(liveTournament.name,liveTournament.location)];break;
case 'FOUR ANIMATION':rows=[row('4','FOUR')];break;case 'SIX ANIMATION':rows=[row('6','SIX')];break;case 'WICKET ANIMATION':rows=[row('W','WICKET')];break;case 'FREE HIT':case 'PENDING':case 'HAT-TRICK BALL':case 'OUT':case 'NOT OUT':rows=[row(label,'')];break;
case 'This Match Stats':{const name=$('live-player').value;if(name&&name!=='Select Player'){const sets=[first,sc].filter(Boolean);const bat=sets.reduce((a,x)=>({r:a.r+n(x.batStats?.[name]?.r),b:a.b+n(x.batStats?.[name]?.b)}),{r:0,b:0});const bowl=sets.reduce((a,x)=>({w:a.w+n(x.bowlStats?.[name]?.w),r:a.r+n(x.bowlStats?.[name]?.r),b:a.b+n(x.bowlStats?.[name]?.b)}),{w:0,r:0,b:0});rows=[row(name,`${bat.r} runs · ${bat.b} balls`),row('Bowling',`${bowl.w}-${bowl.r} · ${over(bowl.b)} ov`)]}break}
case 'LINE':return {title:label,token:graphicToken,kind:'worm-chart',rows:[],wormChart:wormChartData(liveTournament,m,liveRef.s)};
case 'BAR':return {title:label,token:graphicToken,kind:'manhattan-chart',rows:[],manhattanChart:manhattanChartData(liveTournament,m,liveRef.s)};
case 'FOW':{let prev=0;for(const x of [...(sc.history||[]),sc])if(x.wickets>prev){rows.push(row(x.wickets+' · '+(x.dismissed?.at(-1)||'—'),x.runs+' / '+over(x.balls)));prev=x.wickets}break;}case 'WINFIRE':return {title:label,token:graphicToken,kind:'fireworks',expiresAt:graphicToken+6000,rows:[]};case 'TOP RUN SCORER':case 'TOP WICKET TAKER':{const bat=label==='TOP RUN SCORER',leader=leaderData(liveTournament,m,liveRef.s,bat);return {title:label,token:graphicToken,kind:'leader',rows:[],leader:leader?{...leader,bat}:null};}case 'Top Run':rows=[...bats(sc)].sort((a,b)=>parseInt(b[1])-parseInt(a[1])).slice(0,5);break;case 'Top Wicket':rows=[...bowls(sc)].sort((a,b)=>parseInt(b[1])-parseInt(a[1])).slice(0,5);break;
}if(scoreboardInfoLabels.has(label)){const info=scoreboardInfo(liveTournament,m);return {title:label,token:graphicToken,kind:'scoreboard-info',rows,message:info[label]||rows.map(r=>r.join(': ')).join(' · ')||'NO RECORDED DATA YET'};}return {title:label,token:graphicToken,kind:eventGraphics.has(label)?'event':profile?'profile':squads?'squad':chart?'chart':/SUMMARY|Top Run|Top Wicket/.test(label)?'summary':'stat',rows:rows.length?rows.slice(0,16):squads?[]:[row('No recorded data yet','')],profile,chart,squads};}
function paintGraphicButtons(){const visible=!displayHidden;for(const b of document.querySelectorAll('#live-match-page button[data-graphic], .lm-decision[data-graphic]'))b.setAttribute('aria-pressed',String(visible&&(b.dataset.graphic==='SCORE'?!!liveData?.scoring?.started&&scoreVisible&&!customText&&!replacementGraphics.has(graphic)&&graphic!=='TOUR NAME'&&graphic!=='WINFIRE':b.dataset.graphic===graphic)));hideButton.setAttribute('aria-pressed',String(displayHidden));hideButton.textContent=displayHidden?'SHOW DISPLAY':'HIDE DISPLAY';$('live-text-show').setAttribute('aria-pressed',String(visible&&!!customText&&!textScroll));$('live-text-scroll').setAttribute('aria-pressed',String(visible&&!!customText&&textScroll));$('ad-show').setAttribute('aria-pressed',String(visible&&mediaPlay?.kind==='ad'));$('logo-show').setAttribute('aria-pressed',String(visible&&!!logoKey));}
function decisionGraphic(label){return ['PENDING','OUT','NOT OUT'].includes(label)}
async function pushGraphic(){if(!liveData)return;const c=window.CricBroadcast.active();if(!c){liveMsg('Activate a theme to use the overlay.');return}if(liveData.scoring.pendingWicket||(livePendingWicketDraft&&!decisionGraphic(graphic)&&graphic!=='')){liveMsg('Save or cancel the pending wicket first.');return}autoBroadcast(true)}
const hideButton=$('live-hide');hideButton.disabled=false;hideButton.onclick=()=>{displayHidden=!displayHidden;paintGraphicButtons();pushGraphic()};

const fieldDirections=['STRAIGHT','LONG OFF','COVER','POINT','THIRD MAN','FINE LEG','SQUARE LEG','MIDWICKET'];
function fieldShots(sc){return (sc.wagonShots||[]).filter(x=>x.index<(sc.deliveryHistory||[]).length);}
function boundaryOptions(sc){return (sc.deliveryHistory||[]).map((d,index)=>({index,runs:d.boundary??(/^[46]$/.test(d.label)?Number(d.label):0),batter:d.batter||''})).filter(d=>[4,6].includes(d.runs));}
function openFieldGraphic(label,boundaryIndex=null){
 if(liveDialog.open||!liveData)return;const sc=liveData.scoring,wagon=label==='WAGON';
 liveDialog.dataset.mode=wagon?'wagon-boundary':'field-graphic';liveDialog.replaceChildren();const head=el('div','lm-head'),body=el('div','lm-body'),actions=el('div','lm-actions'),error=el('p','lm-error');head.append(el('h2','',wagon?'BOUNDARY DIRECTION':label));if(!wagon)head.append(btn('×','lm-close',()=>liveDialog.close()));
 const select=el('select'),prompt=el('p','lm-note'),field=el('div','field-map-picker'),pitch=el('span','field-map-pitch');field.append(pitch);let direction=null,positions=structuredClone(sc.fieldPositions||[]),shots=fieldShots(sc),options=boundaryOptions(sc).filter(d=>boundaryIndex===null||d.index===boundaryIndex);
 if(wagon){prompt.textContent='SELECT A RECORDED FOUR OR SIX, THEN SELECT SHOT DIRECTION. RIGHT-HANDED VIEW: OFF SIDE RIGHT, LEG / ON SIDE LEFT.';for(const d of options.slice().reverse()){const o=el('option','',`DELIVERY ${d.index+1} · ${d.batter?d.batter+' · ':''}${d.runs===4?'FOUR':'SIX'}${shots.some(x=>x.index===d.index)?' · MARKED':''}`);o.value=String(d.index);select.append(o)}const next=options.slice().reverse().find(d=>!shots.some(x=>x.index===d.index));if(next)select.value=String(next.index);fieldDirections.forEach((name,i)=>{const b=btn(name,'field-direction',()=>{direction=i;for(const node of field.querySelectorAll('button'))node.setAttribute('aria-pressed',String(node===b))});const a=[0,45,75,100,145,215,270,310][i]*Math.PI/180;b.style.left=(50+36*Math.sin(a))+'%';b.style.top=(50-36*Math.cos(a))+'%';field.append(b)});select.onchange=()=>{direction=null;for(const b of field.querySelectorAll('button'))b.setAttribute('aria-pressed','false')};if(!options.length)error.textContent='Record a FOUR or SIX first.';
 }else{prompt.textContent='SELECT A FIELDER, THEN CLICK OR TAP THE FIELD TO MARK THEIR POSITION.';const names=livePlayers(sc.bowling|| (sc.batting===liveData.team1?liveData.team2:liveData.team1));for(const name of names){const o=el('option','',name);o.value=name;select.append(o)}positions=positions.filter(p=>names.includes(p.name));const paint=()=>{for(const marker of field.querySelectorAll('.field-marker'))marker.remove();for(const [i,p] of positions.entries()){const marker=el('span','field-marker',String(i+1));marker.title=p.name;marker.style.left=(50+p.x*45)+'%';marker.style.top=(50+p.y*45)+'%';field.append(marker)}};field.onclick=e=>{if(!select.value)return;const r=field.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.45),y=(e.clientY-r.top-r.height/2)/(r.height*.45);if(x*x+y*y>1)return;positions=positions.filter(p=>p.name!==select.value);if(positions.length>=11){error.textContent='Maximum 11 fielders.';return}positions.push({name:select.value,x:Math.round(x*1000)/1000,y:Math.round(y*1000)/1000});paint()};paint();actions.append(btn('CLEAR MARKS','lm-cancel',()=>{positions=[];paint()}));}
 const show=()=>{const oldShots=sc.wagonShots,oldPositions=sc.fieldPositions;if(wagon){const d=options.find(x=>String(x.index)===select.value);if(!d||direction===null){error.textContent='Select a boundary and direction.';return}sc.wagonShots=[...shots.filter(x=>x.index!==d.index),{...d,direction}];}else{if(!positions.length){error.textContent='Mark at least one player.';return}sc.fieldPositions=positions;}if(!liveSave()){sc.wagonShots=oldShots;sc.fieldPositions=oldPositions;return}customText='';textScroll=false;if(!wagon)airEvents=null;displayHidden=false;scoreVisible=true;clearTimeout(graphicTimer);graphic=label;graphicToken++;liveDialog.close();paintGraphicButtons();pushGraphic()};
 actions.append(btn('CANCEL','lm-cancel',()=>liveDialog.close()),btn(wagon?'SAVE':'CONFIRM','lm-confirm',show));body.append(prompt,select,field,error,actions);liveDialog.append(head,body);liveDialog.showModal();
}

function openManualGraphic(label){if(liveDialog.open)return;liveDialog.dataset.mode='manual-graphic';liveDialog.replaceChildren();const head=el('div','lm-head'),body=el('div','lm-body'),fields=el('div','manual-fields'),error=el('p','lm-error'),actions=el('div','lm-actions');head.append(el('h2','',label+' · GRAPHIC DATA'),btn('×','lm-close',()=>liveDialog.close()));body.append(el('p','lm-note','Enter verified match data. This card is not calculated automatically.'));const inputs=manualFields[label].map((name,i)=>{const l=el('label','',name),input=el('input');input.type=label==='WAGON'?'number':'text';if(label==='WAGON'){input.min='0';input.max='9999';input.step='1';input.value=manualCards[label]?.[i]??'0'}else{input.maxLength=160;input.value=manualCards[label]?.[i]||'';if(label==='PLAYER POSITION')input.placeholder='Position — player name';if(label==='POINT TABLE')input.placeholder='Team | P | W | L | Pts | NRR'}l.append(input);fields.append(l);return input});actions.append(btn('SHOW GRAPHIC','lm-confirm',()=>{const vals=inputs.map(x=>x.value.trim());if(label==='WAGON'&&(!inputs.every(x=>x.checkValidity())||vals.some(x=>x===''))){error.textContent='Enter whole non-negative run counts.';return}if(!vals.some(Boolean)){error.textContent='Enter at least one value.';return}manualCards[label]=vals;customText='';textScroll=false;airEvents=null;displayHidden=false;graphic=label;liveDialog.close();graphicToken++;if(label!=='WAGON'){wagonEnabled=false;$('live-wagon').checked=false;}clearTimeout(graphicTimer);paintGraphicButtons();pushGraphic()}),btn('CANCEL','lm-cancel',()=>liveDialog.close()));if(label==='WAGON'){const field=el('div','wagon-field-picker');field.setAttribute('aria-label','Wagon field directions');manualFields.WAGON.forEach((name,i)=>{const b=btn(name,'wagon-sector',()=>inputs[i].focus());b.style.left=(50+35*Math.sin(i*Math.PI/4))+'%';b.style.top=(50-35*Math.cos(i*Math.PI/4))+'%';field.append(b)});field.append(el('span','wagon-pitch','PITCH'));body.append(field)}body.append(fields,error,actions);liveDialog.append(head,body);liveDialog.showModal()}
function selectGraphic(label){if(label==='PLAYER POSITION'&&graphic!==label){openFieldGraphic(label);return}if(label!=='WAGON'&&manualFields[label]&&graphic!==label){openManualGraphic(label);return}const hadNews=!!customText;customText='';textScroll=false;airEvents=null;displayHidden=false;clearTimeout(graphicTimer);if(label==='SCORE'){if(graphic||hadNews){graphic='';graphicToken++;scoreVisible=true}else scoreVisible=!scoreVisible;}else{graphic=graphic===label?'':label;graphicToken++;if(graphic==='WINFIRE')graphicToken=Date.now();if(graphic&&(replacementGraphics.has(graphic)||['CRR','RR','EXTRA','TOSS','TOUR NAME','WINFIRE'].includes(graphic)))scoreVisible=true;if(graphic&&(eventGraphics.has(graphic)||graphic==='WINFIRE')&&graphic!=='PENDING'){const token=graphicToken;graphicTimer=setTimeout(()=>{if(token!==graphicToken)return;graphic='';graphicToken++;paintGraphicButtons();pushGraphic()},6000)}}if(label!=='WAGON'&&graphic!=='WAGON'){wagonEnabled=false;$('live-wagon').checked=false}clearInterval(weatherRefresh);if(graphic==='WEATHER')loadWeather();if(graphic==='WEATHER')weatherRefresh=setInterval(()=>{if(graphic==='WEATHER'&&location.hash==='#live-match')loadWeather();else clearInterval(weatherRefresh)},300000);paintGraphicButtons();pushGraphic()}
for(const b of document.querySelectorAll('#live-match-page button')){const label=aliases[b.textContent.trim()]||b.textContent.trim();if(!supportedGraphics.has(label)||label==='NEW BATTER PROFILE')continue;b.dataset.graphic=label;b.disabled=true;b.onclick=()=>{if(graphicAllowed(label)){if(label==='WAGON'&&!wagonEnabled){liveMsg('Enable WAGON checkbox first.');return}selectGraphic(label)}};}
for(const b of document.querySelectorAll('#live-graphics button'))if(!b.dataset.graphic)b.title='Not available: this graphic requires additional data or implementation.';
// Existing NEW BATTER PROFILE retains its player-selection function; separate STRIKE BATTER card is available.
$('live-default').onclick=()=>{clearReplayPlayback();clearTimeout(graphicTimer);graphic='';airEvents=null;displayHidden=false;scoreVisible=true;customText='';textScroll=false;mediaPlay=null;logoKey='';paintLogoButton();ballSpeed=null;speedShown=false;wagonEnabled=false;$('live-speed').checked=false;$('live-bowlstat').dataset.speed='';$('live-wagon').checked=false;paintGraphicButtons();pushGraphic()};
function toggleNews(scroll){const v=$('live-custom-text').value.trim();customText=customText===v&&textScroll===scroll?'':v;textScroll=!!customText&&scroll;if(customText){clearTimeout(graphicTimer);graphic='';graphicToken++;airEvents=null;displayHidden=false;scoreVisible=true;}paintGraphicButtons();pushGraphic()}
$('live-text-show').onclick=()=>toggleNews(false);$('live-text-scroll').onclick=()=>toggleNews(true);
$('live-speed').onchange=()=>{if(!$('live-speed').checked){ballSpeed=null;speedShown=false;$('live-bowlstat').dataset.speed='';pushGraphic();return}if(liveDialog.open){$('live-speed').checked=false;return}liveDialog.dataset.mode='ball-speed';liveDialog.replaceChildren();const head=el('div','lm-head'),body=el('div','lm-body'),label=el('label','','SELECT MEASURED SPEED (KM/H)'),select=el('select'),actions=el('div','lm-actions');select.add(new Option('Select speed',''));for(let n=30;n<=200;n++)select.add(new Option(n+' KM/H',String(n)));label.append(select);head.append(el('h2','','BALL SPEED'));const save=btn('SAVE','lm-confirm',()=>{if(!select.value)return;ballSpeed=Number(select.value);speedShown=false;$('live-bowlstat').dataset.speed='';liveDialog.close();pushGraphic()});save.disabled=true;select.onchange=()=>save.disabled=!select.value;actions.append(btn('CANCEL','lm-cancel',()=>liveDialog.close()),save);body.append(label,actions);liveDialog.append(head,body);liveDialog.showModal()};
liveDialog.addEventListener('close',()=>{if(liveDialog.dataset.mode==='ball-speed'&&!ballSpeed)$('live-speed').checked=false;if(liveDialog.dataset.mode==='wagon-boundary')queueMicrotask(openPendingPlayer);else if(pendingWagonIndex!==null)queueMicrotask(openPendingWagon)});
$('live-wagon').onchange=()=>{wagonEnabled=$('live-wagon').checked;if(!wagonEnabled&&graphic==='WAGON'){graphic='';graphicToken++;paintGraphicButtons();pushGraphic()}};
async function uploadBroadcast(file){const channel=window.CricBroadcast.active();if(!channel)throw Error('Activate a theme first.');const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),type=file.type.split(';')[0],size=file.size,step=1024*1024;if(!['video/mp4','video/webm','image/png','image/jpeg','image/webp'].includes(type)||size<1||size>(type.startsWith('image/')?2:64)*step)throw Error('Use MP4/WebM up to 64 MB or PNG/JPG/WebP up to 2 MB.');for(let i=0;i<Math.ceil(size/step);i++){const q=new URLSearchParams({key,id:channel.id,size:String(size),part:String(i)}),r=await fetch('/.netlify/functions/broadcast-media?'+q,{method:'POST',headers:{'Content-Type':type},body:file.slice(i*step,(i+1)*step)});if(!r.ok)throw Error('Upload failed ('+r.status+').')}return key}
let adDuration=0,adTimer;const mediaFeedback=typeof BroadcastChannel==='function'?new BroadcastChannel('cricoverlay.media.finished'):null;if(mediaFeedback)mediaFeedback.onmessage=e=>{const m=e.data;if(mediaPlay&&m?.key===mediaPlay.key&&m?.token===mediaPlay.token){clearTimeout(adTimer);if(mediaPlay.kind==='replay')clearReplayPlayback(true);else{mediaPlay=null;paintGraphicButtons();pushGraphic()}}};function videoDuration(file){return new Promise(resolve=>{const v=document.createElement('video'),u=URL.createObjectURL(file);const done=()=>{clearTimeout(timer);URL.revokeObjectURL(u);resolve(Number.isFinite(v.duration)?v.duration:0)};const timer=setTimeout(done,5000);v.preload='metadata';v.onloadedmetadata=done;v.onerror=done;v.src=u})}
function mediaInput(id,drop,kind){const input=$(id),zone=$(drop);async function load(file){if(!file)return;const ref=liveRef;try{if(!file.type.startsWith(kind+'/'))throw Error('Choose a '+kind+' file.');liveMsg('Uploading '+file.name+'…');const key=await uploadBroadcast(file);if(ref!==liveRef)return;if(kind==='image'){uploadedLogoKey=key;paintLogoButton()}else {const duration=await videoDuration(file);if(ref!==liveRef)return;adKey=key;adDuration=duration;}liveMsg(file.name+' ready.')}catch(e){liveMsg(e.message)}}input.onchange=()=>load(input.files[0]);zone.ondragover=e=>e.preventDefault();zone.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])}}
function paintLogoButton(){const b=$('logo-show');b.disabled=!uploadedLogoKey;b.setAttribute('aria-pressed',String(!!logoKey));b.textContent=logoKey&&logoKey===uploadedLogoKey?'HIDE PHOTO':'SHOW PHOTO'}
$('logo-show').onclick=()=>{if(!uploadedLogoKey){liveMsg('Upload a photo first.');return}logoKey=logoKey===uploadedLogoKey?'':uploadedLogoKey;paintLogoButton();paintGraphicButtons();pushGraphic()};
mediaInput('ad-file','ad-drop','video');mediaInput('logo-file','logo-drop','image');$('ad-show').onclick=()=>{if(!adKey){liveMsg('Upload an ad video first.');return}clearReplayPlayback();mediaPlay=mediaPlay?.kind==='ad'?null:{kind:'ad',key:adKey,token:Date.now()};clearTimeout(adTimer);const ad=mediaPlay;if(ad?.kind==='ad'&&adDuration>0)adTimer=setTimeout(()=>{if(mediaPlay===ad){mediaPlay=null;paintGraphicButtons();pushGraphic()}},adDuration*1000+3000);paintGraphicButtons();pushGraphic()};
const REPLAY_SECONDS=10,REPLAY_SPEED=0.5;
let replayStream=null,replayInterval=null,replayTimer=null,replayRecorders=new Set();
window.addEventListener('hashchange',()=>{if(location.hash!=='#live-match')stopReplay()});
function clearReplayPlayback(publish=false){clearTimeout(replayTimer);if(mediaPlay?.kind==='replay'){mediaPlay=null;if(publish)pushGraphic()}replayButton.setAttribute('aria-pressed','false')}
function stopReplay(){clearInterval(replayInterval);clearReplayPlayback();for(const entry of replayRecorders){clearTimeout(entry.timer);if(entry.recorder.state==='recording')entry.recorder.stop()}replayRecorders.clear();replayStream?.getTracks().forEach(t=>t.stop());replayStream=null}
function recordReplay(){if(!replayStream?.active)return;const r=new MediaRecorder(replayStream,{videoBitsPerSecond:1800000}),parts=[],entry={recorder:r,start:performance.now(),timer:null,resolve:null};replayRecorders.add(entry);r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};r.onstop=()=>{clearTimeout(entry.timer);replayRecorders.delete(entry);entry.resolve?.(parts.length?new Blob(parts,{type:r.mimeType.split(';')[0]}):null)};r.onerror=()=>{clearTimeout(entry.timer);replayRecorders.delete(entry);entry.resolve?.(null)};r.start();entry.timer=setTimeout(()=>{if(r.state==='recording')r.stop()},14000)}
function replayWindow(entries,now){const entry=[...entries].filter(e=>e.recorder.state==='recording'&&now-e.start>=REPLAY_SECONDS*1000).sort((a,b)=>b.start-a.start)[0];return entry?{entry,offset:Math.max(0,(now-entry.start)/1000-REPLAY_SECONDS)}:null}
async function captureReplay(){const selected=replayWindow(replayRecorders,performance.now());if(!selected)throw Error('Wait until at least 10 seconds of video have been recorded.');const {entry,offset}=selected;clearTimeout(entry.timer);const clip=await new Promise(resolve=>{entry.resolve=resolve;entry.recorder.stop()});if(!clip)throw Error('Could not capture replay. Try again.');return {clip,offset}}
const replayButton=[...final.children].find(b=>b.textContent==='REPLAY');$('live-secondary-actions').append(replayButton);replayButton.setAttribute('aria-pressed','false');
replayButton.onclick=async()=>{if(mediaPlay?.kind==='replay'){clearReplayPlayback(true);return}const ref=liveRef;replayButton.disabled=true;try{if(!window.CricBroadcast.active())throw Error('Activate a theme first.');if(!replayStream?.active){if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder)throw Error('Screen capture is not supported by this browser.');const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});if(ref!==liveRef||location.hash!=='#live-match'){stream.getTracks().forEach(t=>t.stop());return}replayStream=stream;stream.getVideoTracks()[0].onended=()=>{if(replayStream===stream){clearReplayPlayback(true);stopReplay()}};recordReplay();replayInterval=setInterval(recordReplay,1000);liveMsg('Replay recording started. Wait 10 seconds, then click REPLAY again.');return}const {clip,offset}=await captureReplay();const key=await uploadBroadcast(clip);if(ref!==liveRef||location.hash!=='#live-match')return;clearTimeout(graphicTimer);graphic='';graphicToken++;airEvents=null;customText='';textScroll=false;displayHidden=false;scoreVisible=true;const replay={kind:'replay',key,token:Date.now(),startOffset:offset,duration:REPLAY_SECONDS,playbackRate:REPLAY_SPEED};mediaPlay=replay;replayButton.setAttribute('aria-pressed','true');paintGraphicButtons();await autoBroadcast(true);if(mediaPlay===replay){replayTimer=setTimeout(()=>{if(mediaPlay===replay)clearReplayPlayback(true)},25000);liveMsg('10-second replay at 0.5× speed.')}}catch(e){liveMsg(e.message)}finally{replayButton.disabled=false}};

function overlayPayload(){const m=liveData,sc=m.scoring;const ids=['live-versus','live-bat1','live-bat2','live-bat1stat','live-bat2stat','live-batting','live-total','live-overs','live-fours','live-sixes','live-bowl','live-bowlstat'];const payload=Object.fromEntries(ids.map(id=>[id,$(id).textContent]));payload.deliveries=[...$('live-deliveries').children].map(x=>x.dataset.overlayLabel||x.textContent.replace(/\s+/g,''));payload.batting=sc.batting;payload.bowling=sc.bowling;
payload.ticker=[sc.batting&&'BATTING · '+sc.batting,sc.bowling&&'BOWLING · '+sc.bowling,liveTournament.name,sc.winner&&sc.decision&&sc.winner+' won the toss and chose to '+sc.decision,'CURRENT RUN RATE · '+payloadRate()].filter(Boolean);
function payloadRate(){return sc.balls?(sc.runs*6/sc.balls).toFixed(2):'0.00'}
payload.info=scoreboardInfo(liveTournament,m);payload.preMatch=[liveTournament.name,sc.winner&&sc.decision&&sc.winner+' won the toss and chose to '+sc.decision].filter(Boolean);
payload.inningsEnded=!!sc.ended;payload.boundaries=[sc.fours||0,sc.sixes||0];
payload.target=sc.target||null;payload.chase=sc.target?[Math.max(0,sc.target-sc.runs),Math.max(0,m.overs*6-sc.balls)]:null;
payload.jerseyColors=['#50e6ed','#ffcf13'];payload.customTeamColors=false;payload.team1=m.team1;payload.team2=m.team2;payload.rate=sc.balls?(sc.runs*6/sc.balls).toFixed(2):'0.00';payload.inningsStarted=sc.started===true;payload.card=graphic&&!['TOUR NAME','TOSS'].includes(graphic)&&graphicAllowed(graphic)?graphicData(graphic):null;payload.events=airEvents;payload.hidden=displayHidden;payload.customText=graphic==='TOUR NAME'?String(liveTournament.name||''):graphic==='TOSS'?scoreboardInfo(liveTournament,m).TOSS:customText;payload.textScroll=['TOUR NAME','TOSS'].includes(graphic)?false:textScroll;payload.ballSpeed=speedShown?ballSpeed:null;payload.logoKey=logoKey;payload.mediaPlay=mediaPlay;payload.scoreVisible=payload.inningsStarted&&scoreVisible&&!customText&&!replacementGraphics.has(graphic)&&!['TOUR NAME','TOSS'].includes(graphic);if(!payload.inningsStarted){for(const id of ids)if(id!=='live-versus')payload[id]='';payload.deliveries=[];payload.rate='';}return payload;}
function broadcastStatus(message=''){$('live-broadcast-status').textContent=message}
const picker=$('active-overlay-theme');
function showActiveThemes(){
 const B=window.CricBroadcast,channels=B.available();
 picker.replaceChildren(...channels.map(c=>new Option(c.theme.name,c.theme.id)));
 if(!channels.length)picker.add(new Option('No active themes',''));
 picker.disabled=!channels.length;picker.value=B.active()?.theme.id||'';
 $('live-overlay').disabled=!channels.length;
}
picker.onchange=()=>{try{window.CricBroadcast.select(picker.value)}catch(e){broadcastStatus(e.message);showActiveThemes()}};
window.CricBroadcast.ready.then(showActiveThemes);
function refreshBroadcast(){showActiveThemes();
 const c=window.CricBroadcast.active();
 broadcastStatus(c?'':'Activate a theme to use the overlay.');
 if(liveData && c && location.hash==='#live-match' && window.CricBroadcast.available().some(channel=>channel.match!==overlayKey()))autoBroadcast();
}
window.addEventListener('cricoverlay:theme',refreshBroadcast);
async function autoBroadcast(manualDecision=false){
 const B=window.CricBroadcast,c=B.active();
 if(!liveData||!c||liveData.scoring.pendingWicket||(livePendingWicketDraft&&!(manualDecision&&(decisionGraphic(graphic)||graphic===''))))return;
 const match=overlayKey();
 if(localStorage.getItem(key+'.pending')&&(!(await syncWork())||localStorage.getItem(key+'.pending')))return;
 try{await B.publish(match,overlayPayload(),c.match!==match);if(liveData&&overlayKey()===match)broadcastStatus()}
 catch(e){if(liveData&&overlayKey()===match)broadcastStatus('Sync failed: '+e.message)}
}
let copyFeedbackTimer;
function copyFeedback(message,ok=false){const n=$('live-copy-status');clearTimeout(copyFeedbackTimer);n.textContent=message;n.dataset.kind=ok?'success':'error';n.hidden=!message;if(ok)copyFeedbackTimer=setTimeout(()=>{n.hidden=true;n.textContent=''},4000)}
$('live-overlay').onclick=async()=>{const button=$('live-overlay'),B=window.CricBroadcast,c=B.active();if(!c){copyFeedback(B.access()?'Activate a theme from THEMES first.':'Overlay access inactive or expired · Contact admin');return}button.disabled=true;copyFeedback('');try{const ok=await B.copy(B.url(c));if(!ok)throw Error('Clipboard unavailable. Copy the link from THEMES.');copyFeedback('Your scoreboard overlay is copied.',true)}catch(e){copyFeedback(e.message)}finally{button.disabled=false}};
window.addEventListener('cricoverlay:theme',()=>copyFeedback(''));
function restoreLive(){if(location.hash!=='#live-match'||liveData)return;try{const ref=JSON.parse(sessionStorage.getItem('cricoverlay.live.'+user.id)||'null'),t=read().find(x=>x.id===ref?.t),st=t&&allStages(t)[ref.s],m=st?.matches?.find(x=>x.id===ref.m);if(m){openLive(t,st,m);return}}catch{}location.hash='tournament-list'}window.addEventListener('hashchange',restoreLive);restoreLive();

let matchContext=null,matchLogos=['',''],matchPending=0,matchGeneration=0;
function openMatch(t,st){matchGeneration++;matchPending=0;matchContext={id:t.id,stageIndex:allStages(t).indexOf(st)};const f=$('match-setup-form');f.reset();$('match-tournament').value=String(t.name||'').toUpperCase();$('match-location').value=String(t.location||'').toUpperCase();$('match-error').textContent='';$('match-notice').textContent='';$('match-create').disabled=false;matchLogos=['',''];for(const i of [1,2]){const preview=$('match-preview'+i);preview.hidden=true;preview.removeAttribute('src');const select=$('match-team'+i);select.replaceChildren(new Option('Select Team '+i,''));for(const name of st.teams)select.add(new Option(name,name));}const type=$('match-type');type.replaceChildren();for(const value of stageOptions)type.add(new Option(value,value));type.value=st.stage;if(!type.value)type.add(new Option(st.stage,st.stage,true,true));location.hash='match-setup';}
for(const i of [1,2]){$('match-logo'+i).addEventListener('change',e=>{const file=e.target.files[0];if(!file)return;const generation=matchGeneration;const error=$('match-error');if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1024*1024){error.textContent='Choose a PNG, JPG or WebP logo up to 1 MB.';e.target.value='';return}matchPending++;$('match-create').disabled=true;const reader=new FileReader();reader.onload=()=>{if(generation!==matchGeneration)return;matchLogos[i-1]=String(reader.result);const preview=$('match-preview'+i);preview.src=matchLogos[i-1];preview.hidden=false;error.textContent='';};reader.onerror=()=>{if(generation===matchGeneration)error.textContent='Could not read the logo.'};reader.onloadend=()=>{if(generation===matchGeneration){matchPending--; $('match-create').disabled=matchPending>0;}};reader.readAsDataURL(file)});}
$('match-cancel').onclick=()=>{matchGeneration++;matchContext=null;location.hash='tournament-list'};
$('match-setup-form').addEventListener('submit',e=>{e.preventDefault();const error=$('match-error'),notice=$('match-notice');error.textContent='';notice.textContent='';if(!matchContext){error.textContent='Select a tournament first.';return}if(matchPending)return;const team1=$('match-team1').value,team2=$('match-team2').value,overs=Number($('match-overs').value);if(!team1||!team2||team1===team2){error.textContent='Select two different teams.';return}if(!Number.isInteger(overs)||overs<1){error.textContent='Enter a valid number of overs.';return}try{const records=read(),t=records.find(x=>x.id===matchContext.id),st=t&&allStages(t)[matchContext.stageIndex];if(!st||!st.teams.includes(team1)||!st.teams.includes(team2)){error.textContent='Tournament or teams have changed. Reopen the match form.';return}const match={id:Date.now().toString(36),matchNumber:Math.max(0,...allStages(t).flatMap(st=>st.matches||[]).map((m,i)=>Number(m.matchNumber)||i+1))+1,type:$('match-type').value,team1,team2,overs,logos:[...matchLogos],status:'created'};(st.matches??=[]).push(match);saveRecords(records);scheduleReport();$('match-create').disabled=true;openLive(t,st,match);}catch{error.textContent='Could not save match. Browser storage may be full.'}});
window.addEventListener('hashchange',()=>{if(location.hash==='#match-setup'&&!matchContext)location.hash='tournament-list'});if(location.hash==='#match-setup')location.hash='tournament-list';
function renderList(){const list=$('tournament-records'),msg=$('tournament-list-status');list.replaceChildren();msg.textContent='';let records;try{records=read()}catch{msg.textContent='Tournament storage is unavailable.';return}if(!records.length){list.append(el('p','tournament-empty','No tournaments created yet.'));return}
function save(){try{saveRecords(records);scheduleReport();renderList();return true}catch{msg.textContent='Could not save changes.';return false}}
for(const t of records){t.players=t.players||{};const row=el('article','tournament-record'),header=el('div','record-header'),info=el('div'),tools=el('div','record-tools');info.append(el('h3','',t.name),el('p','','LOCATION: '+t.location));tools.append(btn('NEXT STAGE','record-next',()=>openTournamentAction('stage',t,data=>{(t.extraStages??=[]).push(data);return save()})),btn('✎','record-edit',()=>openTournamentAction('edit',t,data=>{t.name=data.name;t.location=data.location;return save()})),btn('×','record-delete',()=>openTournamentAction('delete',t,()=>{records.splice(records.indexOf(t),1);return save()})));header.append(info,tools);row.append(header);
for(const st of allStages(t)){const card=el('section','stage-card'),tabs=el('div','stage-tabs'),body=el('div','stage-body'),details=btn('DETAILS','',()=>show(false)),results=btn('RESULTS','',()=>show(true));tabs.append(details,results);card.append(el('h4','stage-title',st.stage),tabs,body);row.append(card);list.append(row);
function show(result){details.setAttribute('aria-selected',String(!result));results.setAttribute('aria-selected',String(result));body.replaceChildren();if(result){body.append(el('p','stage-note','No match results recorded yet.'));return}for(const name of st.teams){const tr=el('div','stage-team'),actions=el('div','team-tools'),players=Object.hasOwn(t.players,name)?t.players[name]:[];tr.append(el('span','stage-team-name',name+' ('+players.length+')'));actions.append(btn('ADD PLAYERS','',()=>openSquad(name,players,filled=>{Object.defineProperty(t.players,name,{value:filled,enumerable:true,writable:true,configurable:true});return save()})),btn('✎','record-edit',()=>openTeamAction('edit',name,n=>{if(n===name)return;if(allStages(t).some(a=>a.teams.some(x=>x!==name&&x.toLowerCase()===n.toLowerCase())))return 'Team already exists.';for(const a of allStages(t))a.teams=a.teams.map(x=>x===name?n:x);Object.defineProperty(t.players,n,{value:players,enumerable:true,writable:true,configurable:true});delete t.players[name];save()})),btn('×','record-delete',()=>openTeamAction('delete',name,()=>{st.teams.splice(st.teams.indexOf(name),1);if(!allStages(t).some(a=>a.teams.includes(name)))delete t.players[name];save()})));actions.firstChild.style.background='#008b70';actions.firstChild.style.color='#fff';tr.append(actions);body.append(tr)}const actions=el('div','stage-actions');actions.append(btn('ADD TEAM','',()=>openTeamAction('add','',n=>{if(st.teams.some(x=>x.toLowerCase()===n.toLowerCase()))return 'Team already exists.';st.teams.push(n);save()})),btn('CONTINUE MATCH','',()=>{const matches=st.matches||[];if(matches.length)openLive(t,st,matches[matches.length-1]);else openMatch(t,st);}));body.append(actions,btn('NEW MATCH','new-match',()=>openMatch(t,st)))}show(false)}}}
document.querySelector('.nav .links a[href="#tournament-list"]').addEventListener('click',()=>{if(location.hash==='#tournament-list'){renderList();window.scrollTo({top:0,behavior:'instant'})}});

form.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(form),name=f.get('name').trim(),venue=f.get('location').trim();if(!name||!venue){status.textContent='Enter tournament name and location.';return}if(teamInput.value.trim()){status.textContent='Click ADD TEAM to include the entered team.';return}if(teams.length<2){status.textContent='Add at least two teams.';return}try{const records=read();records.push({id:Date.now().toString(36),name,location:venue,stage:f.get('stage'),teams:[...teams]});saveRecords(records)}catch{status.textContent='Could not save the tournament in this browser.';return}reset();renderList();location.hash='tournament-list'});
$('tournament-cancel').onclick=()=>{reset();location.hash='home'};window.addEventListener('hashchange',()=>{if(location.hash==='#tournament-list')renderList()});window.addEventListener('storage',e=>{if(e.key===key)renderList()});renderList();})();
