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
function saveRecords(records){localStorage.setItem(key,JSON.stringify(records));localStorage.setItem(key+'.pending',JSON.stringify(changes(state,records)));queueMicrotask(syncWork)}
async function exchange(initial=false){
 const local=read(),cached=JSON.parse(localStorage.getItem(key+'.pending')||'[]');
 let remote=await CricApp.call('work-pull',initial?{}:{revision:state.revision});
 let pending=initial?cached:changes(state,read());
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
  else if(/^[46]$/.test(value))kind='boundary';
  const ball=el('span','live-delivery'+(kind?' '+kind:''),display);
  ball.dataset.overlayLabel=value;ball.title=value;ball.setAttribute('aria-label',value);
  row.append(ball);
 }
}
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
 $('live-fours').textContent='FOURS - '+sc.fours;$('live-sixes').textContent='SIX - '+sc.sixes;
 $('live-bat1').textContent=sc.started&&sc.striker?sc.striker:'BATTER 1';
 $('live-bat2').textContent=sc.started&&sc.nonStriker?sc.nonStriker:'BATTER 2';
 $('live-bowl').textContent=sc.started&&sc.bowler?sc.bowler:'BOWLING 1';
 for(const [id,name] of [['live-bat1stat',sc.striker],['live-bat2stat',sc.nonStriker]]){
  const stat=sc.batStats?.[name]||{r:0,b:0};$(id).textContent=stat.r+'  '+stat.b;
 }
 const bs=sc.bowlStats?.[sc.bowler]||{w:0,r:0,b:0};
 $('live-bowlstat').textContent=(bs.w||0)+'-'+(bs.r||0)+'  '+Math.floor((bs.b||0)/6)+'.'+(bs.b||0)%6;
 liveDrawDeliveries(sc);
 const locked=!sc.started||!!sc.ended||!!sc.needsBatter||!!sc.needsBowler||!!livePendingWicketDraft;
 for(const button of $('live-runs').children)button.disabled=locked||button.textContent==='EDIT';for(const input of $('live-extras').querySelectorAll('input,select'))input.disabled=locked;refreshGraphicAvailability();
 $('live-profiles').firstElementChild.disabled=!sc.started||!!sc.ended;
 swapLive.disabled=!sc.started||!!sc.ended||!!sc.needsBatter;
 const controls=$('live-secondary-actions').children;
 controls[0].textContent=second?'END INNINGS 2':'END INNINGS 1';
 controls[0].disabled=!sc.started||!!sc.ended;
 controls[2].disabled=!sc.started||!!sc.ended||!!sc.needsBatter||!sc.needsBowler;
 controls[3].disabled=!sc.history?.length;
}
function teamColors(t,m){
 return [m.team1,m.team2].map((name,i)=>t.jerseyColors?.[name]||(i?'#ffcf13':'#50e6ed'));
}
const colorDialog=$('team-color-dialog'),colorTeam=$('color-team'),colorValue=$('color-value');
function loadColor(){colorValue.value=teamColors(liveTournament,liveData)[colorTeam.selectedIndex]}
$('team-color-open').onclick=()=>{
 colorTeam.replaceChildren(...[liveData.team1,liveData.team2].map(name=>new Option(name,name)));
 loadColor();$('color-error').textContent='';colorDialog.showModal();
};
colorTeam.onchange=loadColor;
$('color-cancel').onclick=()=>colorDialog.close();
$('team-color-form').onsubmit=e=>{
 e.preventDefault();
 try{
  const records=read(),saved=records.find(t=>t.id===liveTournament.id);
  const colors={...saved.jerseyColors,[colorTeam.value]:colorValue.value};
  saved.jerseyColors=colors;saveRecords(records);
  liveTournament.jerseyColors=colors;colorDialog.close();liveMsg('Color saved for '+colorTeam.value);autoBroadcast();
 }catch{$('color-error').textContent='Could not save team color.'}
};
function openLive(t,st,m){airEvents=null;clearTimeout(graphicTimer);graphic='';graphicToken++;manualCards={};displayHidden=false;scoreVisible=true;paintGraphicButtons();livePendingWicketDraft=null;liveInitialSelections=null;liveRef={t:t.id,s:allStages(t).indexOf(st),m:m.id};liveTournament=t;liveData=m;m.scoring??={started:false,runs:0,wickets:0,balls:0,fours:0,sixes:0,batStats:{},history:[]};m.scoring.runs??=0;m.scoring.wickets??=0;m.scoring.balls??=0;m.scoring.inningsNumber??=1;m.innings??=[];m.scoring.fours??=0;m.scoring.sixes=recoverLegacySixes(m.scoring);m.scoring.batStats??={};m.scoring.bowlStats??={};m.scoring.history??=[];m.scoring.deliveryHistory??=[...(Array.isArray(m.scoring.currentOverDeliveries)?m.scoring.currentOverDeliveries:[])];try{sessionStorage.setItem('cricoverlay.live.'+user.id,JSON.stringify(liveRef))}catch{}$('live-winner').replaceChildren(new Option(m.team1,m.team1),new Option(m.team2,m.team2));$('live-winner').value=m.scoring.winner||m.team1;$('live-decision').value=m.scoring.decision||'Bat';$('live-setup').hidden=true;liveSetup();fillLiveSelect('live-player',[...livePlayers(m.team1),...livePlayers(m.team2)]);clearBall();liveMsg('');$('live-storage').textContent='Storage: '+(new Blob([JSON.stringify(read())]).size/1024).toFixed(1)+' KB (local) ⓘ';liveDraw();location.hash='live-match';if(window.CricBroadcast.active())autoBroadcast();else refreshBroadcast();queueMicrotask(openPendingPlayer);}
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
      saveRecords(records);scheduleReport();liveTournament.players??={};liveTournament.players[team]=filled;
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
   Object.assign(sc,{started:true,striker:a.value,nonStriker:b.value,bowler:c.value,batting:bat,bowling:bowl,needsBatter:null,needsBowler:false,overComplete:false});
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
  liveInitialSelections=null;liveDraw();liveSave();liveModal('second-innings');return;
 }
 if(sc?.inningsNumber===2&&!sc.started){liveModal('second-innings');return}
 liveModal('innings');
};
function liveButtons(id,labels){for(const label of labels){const b=btn(label,'',()=>{});b.disabled=true;$(id).append(b)}}
liveButtons('live-main-actions',['SWAP BATTER','OPENING','SQUAD','MATCH SUMMARY','BATT SUMMARY','BOWL SUMMARY','BATT SUMMARY 2','BOWL SUMMARY 2']);const swapLive=$('live-main-actions').firstElementChild;swapLive.disabled=false;swapLive.onclick=()=>{if(!liveData)return;const sc=liveData.scoring;if(!sc.started||!sc.striker||!sc.nonStriker){liveMsg('Select two batters first.');return}[sc.striker,sc.nonStriker]=[sc.nonStriker,sc.striker];$('live-striker').value=sc.striker;$('live-nonstriker').value=sc.nonStriker;liveSave();liveDraw();liveMsg('Batters swapped.');};liveButtons('live-secondary-actions',['END INNINGS 1','RETIRE BATTER','CHANGE BOWLER','UNDO','AUTO ●']);liveButtons('live-profiles',['NEW BATTER PROFILE','NEW BOWLER PROFILE']);for(const line of ['FOUR ANIMATION|SIX ANIMATION|WICKET ANIMATION|TEAM VS TEAM|NON STRIKE BATTER','LAST WICKET|NEED RUN|PARTNERSHIP|PARTNERSHIP 2|STRIKE BATTER','PLAYER POSITION|THIS STAGE|LINE|BAR|WAGON','FREE HIT|PENDING|OUT|NOT OUT|HAT-TRICK BALL|P1|P2|P3','TOURNAMENT SIX|TOURNAMENT FOUR|INNINGS SIX|INNINGS FOUR','TIMELINE|PROJECTED SCORE|CRR|RR|EXTRA|TARGET|TARGET 2|TOSS|TOUR NAME|WINFIRE|SCORE','WEATHER|POINT TABLE']){const row=el('div','live-row');for(const label of line.split('|')){const b=btn(label,'',()=>{});b.disabled=true;row.append(b)}$('live-graphics').append(row)}
function clearBall(){liveRun=null;for(const b of $('live-runs').children)b.classList.remove('run-selected');for(const c of $('live-extras').querySelectorAll('input'))c.checked=false;}
function chooseRun(n,b){const sc=liveData?.scoring;if(!sc?.started||sc.ended||sc.needsBatter||sc.needsBowler||livePendingWicketDraft)return;liveRun=n;for(const x of $('live-runs').children)x.classList.toggle('run-selected',x===b);recordLiveBall();}
for(const n of [0,1,2,3,4,6]){const b=btn(String(n),'live-cyan',()=>chooseRun(n,b));$('live-runs').append(b)}
const more=btn('More Run','',()=>{const v=prompt('Enter runs (0–99)');if(v!==null&&/^\d{1,2}$/.test(v.trim()))chooseRun(Number(v),more)});$('live-runs').append(more);liveButtons('live-runs',['EDIT']);
function snapshot(sc){const {history,...state}=sc;(sc.history??=[]).push(JSON.parse(JSON.stringify(state)));}
function swapPair(sc){[sc.striker,sc.nonStriker]=[sc.nonStriker,sc.striker]}
function addPlayersFromLivePicker(team,kind){
 const squadDialog=$('squad-dialog');
 liveDialog.close();
 const reopen=()=>{queueMicrotask(()=>{if(location.hash==='#live-match')pickLivePlayer(kind);});};
 squadDialog.addEventListener('close',reopen,{once:true});
 openSquad(team,liveTournament.players?.[team]||[],filled=>{
  const records=read(),record=records.find(x=>x.id===liveRef.t);
  if(!record)return false;
  record.players??={};record.players[team]=filled;
  saveRecords(records);scheduleReport();
  liveTournament.players??={};liveTournament.players[team]=filled;
 });
}
function openPendingPlayer(){const sc=liveData?.scoring;if(!sc?.started||sc.ended||liveDialog.open||location.hash!=='#live-match')return;if(livePendingWicketDraft){pickLivePlayer('batter');return}if(sc.needsBatter)pickLivePlayer('batter');else if(sc.needsBowler)pickLivePlayer('bowler');}
function cancelPendingWicket(){if(livePendingWicketDraft){livePendingWicketDraft=null;clearBall();if(liveDialog.open)liveDialog.close();liveDraw();liveMsg('Wicket delivery cancelled. Score, wickets, overs and bowler figures are unchanged.');return}const sc=liveData?.scoring;if(!sc?.pendingWicket){liveDialog.close();return}const history=sc.history||[];const previous=history.pop();if(previous){liveData.scoring={...previous,history};}else{sc.pendingWicket=false;sc.needsBatter=null;}clearBall();liveSave();liveDraw();liveDialog.close();liveMsg('Wicket cancelled. The delivery and all related score data have been reverted.');}
liveDialog.addEventListener('cancel',e=>{if(liveDialog.dataset.mode==='pending-batter'&&(livePendingWicketDraft||liveData?.scoring?.pendingWicket)){e.preventDefault();cancelPendingWicket();}});liveDialog.addEventListener('click',e=>{if(e.target===liveDialog&&liveDialog.dataset.mode==='pending-batter'&&livePendingWicketDraft)cancelPendingWicket();});
function pickLivePlayer(kind){
 const committed=liveData.scoring,bat=kind==='batter',draft=bat&&livePendingWicketDraft,sc=draft||committed;
 if(sc.ended||liveDialog.open||(bat?!sc.needsBatter:!sc.needsBowler||sc.needsBatter))return;
 const team=bat?sc.batting:(sc.bowling||(sc.batting===liveData.team1?liveData.team2:liveData.team1));
 const names=livePlayersByRole(team,bat?'batter':'bowler').filter(n=>bat?![sc.striker,sc.nonStriker,...(sc.dismissed||[])].includes(n):n!==sc.bowler);
 const allOut=!!draft&&(sc.balls>=liveData.overs*6||sc.wickets>=Math.min(10,Math.max(1,livePlayers(sc.batting).length-1))||(sc.inningsNumber===2&&sc.target&&sc.runs>=sc.target));
 const pendingWicket=!!draft||!!(bat&&sc.pendingWicket);
 liveDialog.dataset.mode=bat?'pending-batter':'pending-bowler';liveDialog.replaceChildren();
 const head=el('div','lm-head'),title=el('h2','',bat?'NEW BATTER':'SELECT BOWLER'),close=btn('×','lm-close',()=>pendingWicket?cancelPendingWicket():liveDialog.close());head.append(title,close);
 const f=el('form','lm-body');
 let selectedBowler='',updateBatterConfirm=()=>{};
 const note=el('p','lm-error',names.length?'':allOut?'No replacement batter is available. Add a player below or confirm the final wicket.':'No eligible squad players. Choose + ADD PLAYER below.');
 if(!bat){
  let statsGrid=null;
  // The first over has no bowler-stats panel. From the second over onward,
  // show the figures first and the bowler dropdown directly underneath.
  if(sc.balls>=6&&sc.needsBowler){
   const stats=el('section','lm-current-stats');
   stats.append(el('h3','','BOWLER STATS'));
   statsGrid=el('div','lm-current-stats-grid');
   for(const label of ['OVERS','RUNS','WICKETS']){
    const cell=el('div','lm-current-stat');
    cell.append(el('span','lm-current-stat-label',label),el('strong','lm-current-stat-value','0'));
    statsGrid.append(cell);
   }
   stats.append(statsGrid);
   f.append(stats);
  }
  const select=el('select','lm-next-bowler-select');
  select.add(new Option('SELECT BOWLER',''));
  for(const name of names)select.add(new Option(name,name));
  select.add(new Option('+ ADD PLAYER','__add_player__'));
  const fieldLabel=el('label','','BOWLER');
  fieldLabel.append(select);
  f.append(fieldLabel);
  function updateBowlerSelection(){
   if(select.value==='__add_player__'){
    addPlayersFromLivePicker(team,'bowler');
    return;
   }
   selectedBowler=select.value;
   confirm.disabled=!selectedBowler;
   if(!statsGrid)return;
   const stat=sc.bowlStats?.[selectedBowler]||{b:0,r:0,w:0};
   const values=[
    Math.floor((stat.b||0)/6)+'.'+((stat.b||0)%6),
    String(stat.r||0),
    String(stat.w||0)
   ];
   [...statsGrid.children].forEach((cell,index)=>{
    cell.querySelector('strong').textContent=selectedBowler?values[index]:'0';
   });
  }
  select.addEventListener('change',updateBowlerSelection);
  f._bowlerSelect=select;
 }else{
  const teamLabel=el('p','lm-note',String(team).toUpperCase());f.append(teamLabel);
  let dismissedSelect=null;
  if(draft&&draft.pendingDismissalType==='Run Out'){
   const dismissedLabel=el('label','','DISMISSED BATTER');
   dismissedSelect=el('select');dismissedSelect.add(new Option('Select dismissed batter',''));
   for(const activeName of [sc.striker,sc.nonStriker].filter(Boolean))dismissedSelect.add(new Option(activeName,activeName));
   dismissedLabel.append(dismissedSelect);f.append(dismissedLabel);
  }
  let select=el('select');select.required=!allOut;select.add(new Option('Select new batter',''));
  for(const n of names)select.add(new Option(n,n));
  select.add(new Option('+ ADD PLAYER','__add_player__'));
  const fieldLabel=el('label','','SELECT NEW BATTER');fieldLabel.append(select);f.append(fieldLabel);
  select.addEventListener('change',()=>{
   if(select.value==='__add_player__'){addPlayersFromLivePicker(team,'batter');return;}
   updateBatterConfirm();
  });
  updateBatterConfirm=()=>{confirm.disabled=!!(dismissedSelect&&!dismissedSelect.value)||!!(!allOut&&(!select||!select.value));};
  if(dismissedSelect)dismissedSelect.addEventListener('change',updateBatterConfirm);
  f._playerSelect=select;f._dismissedSelect=dismissedSelect;
 }
 const actions=el('div','lm-actions'),cancel=btn('CANCEL','lm-cancel',()=>pendingWicket?cancelPendingWicket():liveDialog.close()),confirm=el('button','lm-confirm',bat?(allOut?'CONFIRM WICKET':'SAVE'):'SAVE');confirm.type='submit';actions.append(cancel,confirm);
 if(!bat)confirm.disabled=true;
 if(bat)confirm.disabled=!names.length&&!allOut;
 f.append(note,actions);liveDialog.append(head,f);
 if(bat&&draft)updateBatterConfirm();
 f.onsubmit=e=>{
  e.preventDefault();
  if(bat&&draft){
   const select=f._playerSelect,dismissedSelect=f._dismissedSelect;
   if(dismissedSelect&&!dismissedSelect.value)return;
   if(!allOut&&!select?.value)return;
   // Keep the wicket and replacement batter provisional until SAVE.
   const committedDraft=JSON.parse(JSON.stringify(draft));
   if(committedDraft.pendingDismissalType==='Run Out'){
    const dismissed=dismissedSelect.value;
    committedDraft.dismissed??=[];committedDraft.dismissed.push(dismissed);
    committedDraft.needsBatter=committedDraft.striker===dismissed?'striker':'nonStriker';
    committedDraft.pendingDismissalType=null;
   }
   if(select?.value)committedDraft[committedDraft.needsBatter||'striker']=select.value;
   committedDraft.needsBatter=null;committedDraft.pendingWicket=false;
   const maxWickets=Math.min(10,Math.max(1,livePlayers(committedDraft.batting).length-1));
   if(committedDraft.balls>=liveData.overs*6||committedDraft.wickets>=maxWickets||(committedDraft.inningsNumber===2&&committedDraft.target&&committedDraft.runs>=committedDraft.target)){committedDraft.ended=true;committedDraft.targetReached=!!(committedDraft.inningsNumber===2&&committedDraft.target&&committedDraft.runs>=committedDraft.target);committedDraft.needsBowler=false;committedDraft.needsBatter=null;}
   const previousScoring=liveData.scoring;liveData.scoring=committedDraft;
   if(!liveSave()){liveData.scoring=previousScoring;return;}
   livePendingWicketDraft=null;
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
  liveDraw();liveDialog.close();liveMsg(sc.needsBowler?'Over complete. Select next bowler.':'Player updated.');queueMicrotask(openPendingPlayer);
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
  else{bowler.w++;sc.dismissed.push(sc.striker);sc.pendingDismissalType=null;sc.dismissedBatter=sc.striker;}
 }
 const delivery={runs:n+extra,label:w?'W':wide?'Wd'+(n?'+'+n:''):nb?'Nb'+(n?'+'+n:''):bye?n+'B':lb?n+'LB':String(n),legal};
 (sc.deliveryHistory??=[]).push(delivery);(sc.currentOverDeliveries??=[]).push(delivery);
 if(n%2)swapPair(sc);
 if(legal&&sc.balls%6===0){swapPair(sc);sc.overComplete=true;sc.needsBowler=true;}
 if(w&&dismissalType!=='Run Out'){
  sc.needsBatter=sc.striker===sc.dismissedBatter?'striker':'nonStriker';
 }
 if(!w&&(sc.balls>=liveData.overs*6||sc.wickets>=Math.min(10,Math.max(1,livePlayers(sc.batting).length-1)))){sc.ended=true;sc.needsBowler=false;sc.needsBatter=null;sc.pendingWicket=false}
 if(!w&&sc.inningsNumber===2&&sc.target&&sc.runs>=sc.target){sc.ended=true;sc.targetReached=true;sc.needsBowler=false;sc.needsBatter=null;sc.pendingWicket=false;}
}
function recordLiveBall(){
 const sc=liveData?.scoring;if(!sc?.started||sc.ended||sc.needsBatter||sc.needsBowler||livePendingWicketDraft)return;
 const extras=[...$('live-extras').querySelectorAll('input:checked')].map(x=>x.value),w=extras.includes('Wicket'),wide=extras.includes('Wide'),nb=extras.includes('No Ball'),bye=extras.includes('Bye'),lb=extras.includes('Leg Byes'),type=$('live-extras').querySelector('select').value;
 if([wide,nb,bye,lb].filter(Boolean).length>1){liveMsg('Select only one extra type.');return}
 if(w&&(wide||nb)&&type!=='Run Out'&&!(wide&&type==='Stumped')){liveMsg('Invalid dismissal for this delivery.');return}
 if(liveRun===null&&!extras.length){liveMsg('Select runs or an extra first.');return}
 const n=liveRun??0,legal=!wide&&!nb,extra=wide||nb?1:0;
 if(w&&n>0&&type!=='Run Out'){liveMsg('Runs with this dismissal are not supported. Use Run Out to record completed runs with a wicket.');return}
 if(w){
  const draft=JSON.parse(JSON.stringify(sc));snapshot(draft);applyLiveDelivery(draft,{n,legal,extra,wide,nb,bye,lb,w:true,dismissalType:type});
  livePendingWicketDraft=draft;clearBall();liveDraw();liveMsg('Wicket is pending. It will count only after SAVE. CANCEL will discard the entire delivery.');openPendingPlayer();return;
 }
 snapshot(sc);applyLiveDelivery(sc,{n,legal,extra,wide,nb,bye,lb,w:false});clearBall();if(!liveSave())return;cueDelivery(sc.history.at(-1),sc);liveDraw();liveMsg(sc.ended?'Innings complete.':sc.needsBowler?'Over complete. Select next bowler.':'Delivery recorded.');openPendingPlayer();
}
const secondary=$('live-secondary-actions').children;secondary[0].onclick=()=>{if(!confirm('End innings?'))return;const sc=liveData.scoring;snapshot(sc);sc.ended=true;sc.needsBowler=false;sc.needsBatter=null;liveSave();liveDraw()};secondary[2].onclick=()=>pickLivePlayer('bowler');secondary[3].onclick=()=>{const sc=liveData.scoring,h=sc.history;if(!h?.length)return;airEvents=null;liveData.scoring={...h.pop(),history:h};clearBall();liveSave();liveDraw();liveMsg('Last action undone.');queueMicrotask(openPendingPlayer);};$('live-profiles').firstElementChild.onclick=()=>{if(liveData?.scoring?.needsBatter)pickLivePlayer('batter');else if(graphicAllowed('NEW BATTER PROFILE'))selectGraphic('NEW BATTER PROFILE')};
let airEvents=null;
function cueDelivery(before,after){
 const cards=deliveryCards(before,after);
 if(cards.length)airEvents={start:Date.now(),cards};
}
function overlayKey(){return 'cricoverlay.overlay.v1.'+liveRef.t+'.'+liveRef.s+'.'+liveRef.m;}
let graphic='',graphicToken=0,graphicTimer=0,displayHidden=false,scoreVisible=true;let manualCards={};const manualFields={'WEATHER':['Condition','Temperature','Humidity','Wind'],'PLAYER POSITION':['Position 1','Position 2','Position 3','Position 4','Position 5','Position 6','Position 7','Position 8','Position 9','Position 10','Position 11'],'POINT TABLE':['Team / P / W / L / Pts / NRR 1','Team / P / W / L / Pts / NRR 2','Team / P / W / L / Pts / NRR 3','Team / P / W / L / Pts / NRR 4','Team / P / W / L / Pts / NRR 5','Team / P / W / L / Pts / NRR 6','Team / P / W / L / Pts / NRR 7','Team / P / W / L / Pts / NRR 8'],'P1':['Over range','Fielding restriction'],'P2':['Over range','Fielding restriction'],'P3':['Over range','Fielding restriction'],'WAGON':['Straight','Long off','Cover','Point','Third man','Fine leg','Square leg','Midwicket']};const eventGraphics=new Set(['FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION','FREE HIT','PENDING','OUT','NOT OUT','HAT-TRICK BALL']);
const preInningsGraphics=new Set(['SQUAD','TEAM VS TEAM','THIS STAGE','TOUR NAME','TOSS','TOURNAMENT SIX','TOURNAMENT FOUR','Tournament stats','WEATHER','POINT TABLE','PLAYER POSITION']);
function graphicAllowed(label){const sc=liveData?.scoring;return !!sc&&(label!=='TOSS'||!!(sc.winner&&sc.decision))&&(sc.started===true||preInningsGraphics.has(label))}
function refreshGraphicAvailability(){for(const b of document.querySelectorAll('#live-match-page button[data-graphic]'))b.disabled=!graphicAllowed(b.dataset.graphic);if(graphic&&!graphicAllowed(graphic))graphic='';paintGraphicButtons()}
const supportedGraphics=new Set(['TIMELINE','PROJECTED SCORE','OPENING','SQUAD','MATCH SUMMARY','BATT SUMMARY','BOWL SUMMARY','BATT SUMMARY 2','BOWL SUMMARY 2','NEW BATTER PROFILE','NEW BOWLER PROFILE','FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION','TEAM VS TEAM','NON STRIKE BATTER','STRIKE BATTER','LAST WICKET','NEED RUN','PARTNERSHIP','PARTNERSHIP 2','TOURNAMENT SIX','TOURNAMENT FOUR','Tournament stats','THIS STAGE','INNINGS SIX','INNINGS FOUR','CRR','RR','EXTRA','TARGET','TARGET 2','TOSS','TOUR NAME','SCORE','FREE HIT','PENDING','HAT-TRICK BALL','OUT','NOT OUT','LINE','BAR',...Object.keys(manualFields),'This Match Stats','Top Run','Top Wicket']);
function graphicData(label){const m=liveData,sc=m.scoring,first=m.innings?.[0],cur=sc.inningsNumber===2?sc:null;const n=(v)=>Number(v)||0,over=b=>Math.floor(n(b)/6)+'.'+n(b)%6,rate=(r,b)=>b?(r*6/b).toFixed(2):'0.00';const row=(a,b)=>[String(a),String(b)];const batter=(name)=>{const x=sc.batStats?.[name]||{};return [row(name||'Not selected',`${n(x.r)} runs · ${n(x.b)} balls`)]};const bats=x=>Object.entries(x?.batStats||{}).map(([k,v])=>row(k,`${n(v.r)} (${n(v.b)})`));const bowls=x=>Object.entries(x?.bowlStats||{}).map(([k,v])=>row(k,`${n(v.w)}-${n(v.r)} · ${over(v.b)} ov`));let rows=[],profile=null,chart=null,squads=null;if(manualFields[label]){const vals=manualCards[label]||[];if(label==='WAGON'){chart={type:'wagon',values:vals.map(Number),labels:manualFields[label]};rows=[row('Recorded directional runs',vals.reduce((a,b)=>a+Number(b),0))]}else if(label==='POINT TABLE'){rows=vals.filter(Boolean).map((v,i)=>row(i+1,v))}else if(label==='PLAYER POSITION'){rows=vals.filter(Boolean).map((v,i)=>row(i+1,v))}else rows=vals.map((v,i)=>row(manualFields[label][i],v)).filter(x=>x[1]);}switch(label){
case 'OPENING':{const initial=sc.history?.[0]||sc;rows=[...batter(initial.striker),...batter(initial.nonStriker)];break;}
case 'SQUAD':squads=[m.team1,m.team2].map(team=>({team,players:(liveTournament.players?.[team]||[]).map(p=>typeof p==='string'?p:[p.name,...(p.flags||[])].join(' · ')).filter(Boolean).slice(0,22)}));rows=[];break;
case 'MATCH SUMMARY':rows=[...(first?[row(first.batting,`${first.runs}-${first.wickets} (${over(first.balls)})`)]:[]),row(sc.batting||m.team1,`${sc.runs}-${sc.wickets} (${over(sc.balls)})`),row('Status',$('live-instruction').textContent)];break;
case 'BATT SUMMARY':rows=bats(first||sc);break;case 'BOWL SUMMARY':rows=bowls(first||sc);break;case 'BATT SUMMARY 2':rows=bats(cur);break;case 'BOWL SUMMARY 2':rows=bowls(cur);break;
case 'NEW BATTER PROFILE':case 'STRIKE BATTER':case 'NON STRIKE BATTER':case 'NEW BOWLER PROFILE':{const bowling=label==='NEW BOWLER PROFILE',name=bowling?sc.bowler:label==='NON STRIKE BATTER'?sc.nonStriker:sc.striker,team=bowling?sc.bowling:sc.batting,player=(liveTournament.players?.[team]||[]).find(p=>(typeof p==='string'?p:p.name)===name),stat=(bowling?sc.bowlStats:sc.batStats)?.[name]||{};profile={name:name||'Not selected',team:team||'',role:typeof player==='object'?player.role||'':bowling?'Bowler':'Batter',photo:typeof player==='object'&&squadPhotoPattern.test(player.photo||'')&&player.photo.length<=16000?player.photo:''};rows=bowling?[row('Wickets',n(stat.w)),row('Runs conceded',n(stat.r)),row('Overs',over(stat.b)),row('Economy',rate(stat.r,stat.b))]:[row('Runs',n(stat.r)),row('Balls',n(stat.b)),row('Strike rate',stat.b?(n(stat.r)*100/stat.b).toFixed(2):'0.00')];break;}
case 'TEAM VS TEAM':rows=[row(m.team1,'VS'),row(m.team2,liveTournament.name)];break;
case 'LAST WICKET':{const name=sc.dismissed?.at(-1);rows=name?batter(name):[];break}
case 'NEED RUN':case 'TARGET':case 'TARGET 2':case 'RR':if(sc.target){const need=Math.max(0,sc.target-sc.runs),balls=Math.max(0,m.overs*6-sc.balls);rows=[row('Target',sc.target),row('Need',`${need} runs from ${balls} balls`),row('Required rate',balls?rate(need,balls):'—')]}break;
case 'PARTNERSHIP':case 'PARTNERSHIP 2':{const hist=sc.history||[];let start=hist.findIndex(x=>x.wickets===sc.wickets);const base=sc.wickets===0?{runs:0,balls:0}:start>=0?hist[start]:null;if(!base)break;rows=[row('Current partnership',`${Math.max(0,sc.runs-base.runs)} runs · ${Math.max(0,sc.balls-base.balls)} legal balls`),row(sc.striker||'—',sc.nonStriker||'—')];break;}
case 'TOURNAMENT SIX':case 'TOURNAMENT FOUR':case 'Tournament stats':{const matches=allStages(liveTournament).flatMap(st=>st.matches||[]).map(x=>x.id===m.id?m:x);const innings=matches.flatMap(x=>[...(x.innings||[]),x.scoring].filter(Boolean));const fours=innings.reduce((a,x)=>a+n(x.fours),0),sixes=innings.reduce((a,x)=>a+n(x.sixes),0);rows=label==='TOURNAMENT SIX'?[row('Sixes',sixes)]:label==='TOURNAMENT FOUR'?[row('Fours',fours)]:[row('Matches created',matches.length),row('Fours',fours),row('Sixes',sixes)];break;}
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
case 'LINE':case 'BAR':{const deliveries=sc.deliveryHistory||[];if(deliveries.length&&deliveries.every(d=>typeof d.runs==='number')){let legal=0,total=0,overRuns=0;const values=[];for(const d of deliveries){total+=d.runs;overRuns+=d.runs;if(d.legal)legal++;if(d.legal&&legal%6===0){values.push(label==='LINE'?total:overRuns);overRuns=0}}if(legal%6||overRuns||!values.length)values.push(label==='LINE'?total:overRuns);chart={type:label==='LINE'?'line':'bar',values:values.slice(-30),first:Math.max(1,values.length-29)};rows=[row('Total',sc.runs),row('Overs',over(sc.balls))]}else rows=[row('Chart data unavailable','Record new innings deliveries to enable charts')];break;}
case 'Top Run':rows=[...bats(sc)].sort((a,b)=>parseInt(b[1])-parseInt(a[1])).slice(0,5);break;case 'Top Wicket':rows=[...bowls(sc)].sort((a,b)=>parseInt(b[1])-parseInt(a[1])).slice(0,5);break;
}return {title:label,token:graphicToken,kind:eventGraphics.has(label)?'event':profile?'profile':squads?'squad':chart?'chart':/SUMMARY|Top Run|Top Wicket/.test(label)?'summary':'stat',rows:rows.length?rows.slice(0,16):squads?[]:[row('No recorded data yet','')],profile,chart,squads};}
function paintGraphicButtons(){for(const b of document.querySelectorAll('#live-main-actions button,#live-graphics button,#live-match-page button'))if(supportedGraphics.has(b.textContent.trim()))b.setAttribute('aria-pressed',String(b.textContent.trim()==='SCORE'?!!liveData?.scoring?.started&&scoreVisible:b.textContent.trim()===graphic));hideButton.setAttribute('aria-pressed',String(displayHidden));hideButton.textContent=displayHidden?'SHOW DISPLAY':'HIDE DISPLAY'}
async function pushGraphic(){if(!liveData)return;const c=window.CricBroadcast.active();if(!c){liveMsg('Activate a theme to use the overlay.');return}if(liveData.scoring.pendingWicket||livePendingWicketDraft){liveMsg('Save or cancel the pending wicket first.');return}autoBroadcast()}
const hideButton=[...document.querySelectorAll('#live-match-page button')].find(b=>b.textContent.trim()==='HIDE DISPLAY');hideButton.disabled=false;hideButton.onclick=()=>{displayHidden=!displayHidden;paintGraphicButtons();pushGraphic()};
function openManualGraphic(label){if(liveDialog.open)return;liveDialog.dataset.mode='manual-graphic';liveDialog.replaceChildren();const head=el('div','lm-head'),body=el('div','lm-body'),fields=el('div','manual-fields'),error=el('p','lm-error'),actions=el('div','lm-actions');head.append(el('h2','',label+' · GRAPHIC DATA'),btn('×','lm-close',()=>liveDialog.close()));body.append(el('p','lm-note','Enter verified match data. This card is not calculated automatically.'));const inputs=manualFields[label].map((name,i)=>{const l=el('label','',name),input=el('input');input.type=label==='WAGON'?'number':'text';if(label==='WAGON'){input.min='0';input.max='9999';input.step='1';input.value=manualCards[label]?.[i]??'0'}else{input.maxLength=160;input.value=manualCards[label]?.[i]||'';if(label==='PLAYER POSITION')input.placeholder='Position — player name';if(label==='POINT TABLE')input.placeholder='Team | P | W | L | Pts | NRR'}l.append(input);fields.append(l);return input});actions.append(btn('SHOW GRAPHIC','lm-confirm',()=>{const vals=inputs.map(x=>x.value.trim());if(label==='WAGON'&&(!inputs.every(x=>x.checkValidity())||vals.some(x=>x===''))){error.textContent='Enter whole non-negative run counts.';return}if(!vals.some(Boolean)){error.textContent='Enter at least one value.';return}manualCards[label]=vals;liveDialog.close();graphic=label;graphicToken++;clearTimeout(graphicTimer);paintGraphicButtons();pushGraphic()}),btn('CANCEL','lm-cancel',()=>liveDialog.close()));body.append(fields,error,actions);liveDialog.append(head,body);liveDialog.showModal()}
function selectGraphic(label){airEvents=null;if(manualFields[label]&&graphic!==label){openManualGraphic(label);return}if(label==='SCORE'){scoreVisible=!scoreVisible;}else{clearTimeout(graphicTimer);graphic=graphic===label?'':label;graphicToken++;if(graphic&&eventGraphics.has(graphic)){const token=graphicToken;graphicTimer=setTimeout(()=>{if(token!==graphicToken)return;graphic='';graphicToken++;paintGraphicButtons();pushGraphic()},4500)}}paintGraphicButtons();pushGraphic()}
for(const b of document.querySelectorAll('#live-match-page button')){const label=b.textContent.trim();if(!supportedGraphics.has(label)||label==='NEW BATTER PROFILE')continue;b.dataset.graphic=label;b.disabled=true;b.onclick=()=>{if(graphicAllowed(label))selectGraphic(label)};}
for(const b of document.querySelectorAll('#live-graphics button'))if(!b.dataset.graphic)b.title='Not available: this graphic requires additional data or implementation.';
// Existing NEW BATTER PROFILE retains its player-selection function; separate STRIKE BATTER card is available.
function overlayPayload(){const m=liveData,sc=m.scoring;const ids=['live-versus','live-bat1','live-bat2','live-bat1stat','live-bat2stat','live-batting','live-total','live-overs','live-fours','live-sixes','live-bowl','live-bowlstat'];const payload=Object.fromEntries(ids.map(id=>[id,$(id).textContent]));payload.deliveries=[...$('live-deliveries').children].map(x=>x.dataset.overlayLabel||x.textContent.replace(/\s+/g,''));payload.batting=sc.batting;payload.bowling=sc.bowling;
payload.ticker=[sc.batting&&'BATTING · '+sc.batting,sc.bowling&&'BOWLING · '+sc.bowling,liveTournament.name,sc.winner&&sc.decision&&sc.winner+' won the toss and chose to '+sc.decision,'CURRENT RUN RATE · '+payloadRate()].filter(Boolean);
function payloadRate(){return sc.balls?(sc.runs*6/sc.balls).toFixed(2):'0.00'}
payload.preMatch=[liveTournament.name,sc.winner&&sc.decision&&sc.winner+' won the toss and chose to '+sc.decision].filter(Boolean);
payload.inningsEnded=!!sc.ended;payload.boundaries=[sc.fours||0,sc.sixes||0];
payload.target=sc.target||null;payload.chase=sc.target?[Math.max(0,sc.target-sc.runs),Math.max(0,m.overs*6-sc.balls)]:null;
payload.jerseyColors=teamColors(liveTournament,m);payload.team1=m.team1;payload.team2=m.team2;payload.rate=sc.balls?(sc.runs*6/sc.balls).toFixed(2):'0.00';payload.inningsStarted=sc.started===true;payload.card=graphic&&graphicAllowed(graphic)?graphicData(graphic):null;payload.events=airEvents;payload.hidden=displayHidden;payload.scoreVisible=payload.inningsStarted&&scoreVisible;if(!payload.inningsStarted){for(const id of ids)if(id!=='live-versus')payload[id]='';payload.deliveries=[];payload.rate='';}return payload;}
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
async function autoBroadcast(){
 const B=window.CricBroadcast,c=B.active();
 if(!liveData||!c||liveData.scoring.pendingWicket||livePendingWicketDraft)return;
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
$('match-setup-form').addEventListener('submit',e=>{e.preventDefault();const error=$('match-error'),notice=$('match-notice');error.textContent='';notice.textContent='';if(!matchContext){error.textContent='Select a tournament first.';return}if(matchPending)return;const team1=$('match-team1').value,team2=$('match-team2').value,overs=Number($('match-overs').value);if(!team1||!team2||team1===team2){error.textContent='Select two different teams.';return}if(!Number.isInteger(overs)||overs<1){error.textContent='Enter a valid number of overs.';return}try{const records=read(),t=records.find(x=>x.id===matchContext.id),st=t&&allStages(t)[matchContext.stageIndex];if(!st||!st.teams.includes(team1)||!st.teams.includes(team2)){error.textContent='Tournament or teams have changed. Reopen the match form.';return}const match={id:Date.now().toString(36),type:$('match-type').value,team1,team2,overs,logos:[...matchLogos],status:'created'};(st.matches??=[]).push(match);saveRecords(records);scheduleReport();$('match-create').disabled=true;openLive(t,st,match);}catch{error.textContent='Could not save match. Browser storage may be full.'}});
window.addEventListener('hashchange',()=>{if(location.hash==='#match-setup'&&!matchContext)location.hash='tournament-list'});if(location.hash==='#match-setup')location.hash='tournament-list';
function renderList(){const list=$('tournament-records'),msg=$('tournament-list-status');list.replaceChildren();msg.textContent='';let records;try{records=read()}catch{msg.textContent='Tournament storage is unavailable.';return}if(!records.length){list.append(el('p','tournament-empty','No tournaments created yet.'));return}
function save(){try{saveRecords(records);scheduleReport();renderList();return true}catch{msg.textContent='Could not save changes.';return false}}
for(const t of records){t.players=t.players||{};const row=el('article','tournament-record'),header=el('div','record-header'),info=el('div'),tools=el('div','record-tools');info.append(el('h3','',t.name),el('p','','LOCATION: '+t.location));tools.append(btn('NEXT STAGE','record-next',()=>openTournamentAction('stage',t,data=>{(t.extraStages??=[]).push(data);return save()})),btn('✎','record-edit',()=>openTournamentAction('edit',t,data=>{t.name=data.name;t.location=data.location;return save()})),btn('×','record-delete',()=>openTournamentAction('delete',t,()=>{records.splice(records.indexOf(t),1);return save()})));header.append(info,tools);row.append(header);
for(const st of allStages(t)){const card=el('section','stage-card'),tabs=el('div','stage-tabs'),body=el('div','stage-body'),details=btn('DETAILS','',()=>show(false)),results=btn('RESULTS','',()=>show(true));tabs.append(details,results);card.append(el('h4','stage-title',st.stage),tabs,body);row.append(card);list.append(row);
function show(result){details.setAttribute('aria-selected',String(!result));results.setAttribute('aria-selected',String(result));body.replaceChildren();if(result){body.append(el('p','stage-note','No match results recorded yet.'));return}for(const name of st.teams){const tr=el('div','stage-team'),actions=el('div','team-tools'),players=Object.hasOwn(t.players,name)?t.players[name]:[];tr.append(el('span','stage-team-name',name+' ('+players.length+')'));actions.append(btn('ADD PLAYERS','',()=>openSquad(name,players,filled=>{Object.defineProperty(t.players,name,{value:filled,enumerable:true,writable:true,configurable:true});return save()})),btn('✎','record-edit',()=>openTeamAction('edit',name,n=>{if(n===name)return;if(allStages(t).some(a=>a.teams.some(x=>x!==name&&x.toLowerCase()===n.toLowerCase())))return 'Team already exists.';for(const a of allStages(t))a.teams=a.teams.map(x=>x===name?n:x);Object.defineProperty(t.players,n,{value:players,enumerable:true,writable:true,configurable:true});delete t.players[name];save()})),btn('×','record-delete',()=>openTeamAction('delete',name,()=>{st.teams.splice(st.teams.indexOf(name),1);if(!allStages(t).some(a=>a.teams.includes(name)))delete t.players[name];save()})));actions.firstChild.style.background='#008b70';actions.firstChild.style.color='#fff';tr.append(actions);body.append(tr)}const actions=el('div','stage-actions');actions.append(btn('ADD TEAM','',()=>openTeamAction('add','',n=>{if(st.teams.some(x=>x.toLowerCase()===n.toLowerCase()))return 'Team already exists.';st.teams.push(n);save()})),btn('CONTINUE MATCH','',()=>{const matches=st.matches||[];if(matches.length)openLive(t,st,matches[matches.length-1]);else openMatch(t,st);}));body.append(actions,btn('NEW MATCH','new-match',()=>openMatch(t,st)))}show(false)}}}
document.querySelector('.nav .links a[href="#tournament-list"]').addEventListener('click',()=>{if(location.hash==='#tournament-list'){renderList();window.scrollTo({top:0,behavior:'instant'})}});

form.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(form),name=f.get('name').trim(),venue=f.get('location').trim();if(!name||!venue){status.textContent='Enter tournament name and location.';return}if(teamInput.value.trim()){status.textContent='Click ADD TEAM to include the entered team.';return}if(teams.length<2){status.textContent='Add at least two teams.';return}try{const records=read();records.push({id:Date.now().toString(36),name,location:venue,stage:f.get('stage'),teams:[...teams]});saveRecords(records)}catch{status.textContent='Could not save the tournament in this browser.';return}reset();renderList();location.hash='tournament-list'});
$('tournament-cancel').onclick=()=>{reset();location.hash='home'};window.addEventListener('hashchange',()=>{if(location.hash==='#tournament-list')renderList()});window.addEventListener('storage',e=>{if(e.key===key)renderList()});renderList();})();
