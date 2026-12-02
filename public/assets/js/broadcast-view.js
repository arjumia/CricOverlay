(()=>{const $=id=>document.getElementById(id),root=$('broadcast-output'),canvas=$('bar'),ctx=canvas.getContext('2d'),bg=new Image();bg.src='assets/images/reference-clean.png';const id=new URLSearchParams(location.search).get('id');if(!/^[a-f0-9]{32}$/.test(id||''))return;const url=new URL('/.netlify/functions/app',location.href);url.searchParams.set('id',id);let revision=-1,ready=false,latest=null,lastCardKey="",lastCardData="",eventTimer=0,expiredEvent="",lastGood=0;
function txt(v,x,y,w,size,color='#fff',align='center',weight='bold'){ctx.save();ctx.beginPath();ctx.rect(x,0,w,80);ctx.clip();ctx.fillStyle=color;ctx.font=`${weight} ${root.dataset.theme==='cpl'?Math.round(size*1.14):size}px Arial`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(v??''),align==='left'?x+3:x+w/2,y,w-4);ctx.restore()}
function team(v,x,w){const a=String(v||'').toUpperCase().split(/\s+/);if(a.length===1){txt(a[0],x,40,w,20);return}const split=Math.ceil(a.length/2);txt(a.slice(0,split).join(' '),x,25,w,19);txt(a.slice(split).join(' '),x,55,w,19)}
const sideCards=new Set(['TIMELINE','PROJECTED SCORE','NEED RUN','TARGET','TARGET 2','THIS STAGE','PARTNERSHIP','PARTNERSHIP 2','CRR','RR','EXTRA','LAST WICKET','INNINGS SIX','INNINGS FOUR']);
const centerEvents=new Set(['BOUNDARY','DELIVERY','WICKET','FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION','FREE HIT','OUT','NOT OUT','PENDING','HAT-TRICK BALL']);
let tickerKey='',tickerStart=0,animationKey='',animationStart=0;
function ribbonTicker(lines,now){
 const key=lines.join('|');if(key!==tickerKey){tickerKey=key;tickerStart=now}
 ctx.save();ctx.font='bold 20px Arial';ctx.fillStyle='#231e33';ctx.textAlign='left';ctx.textBaseline='middle';
 const width=414,pad=14,items=lines.map(value=>{const text=String(value).toUpperCase(),w=ctx.measureText(text).width;return {text,w,duration:Math.max(3000,1800+Math.max(0,w-width+2*pad)/0.065)}});
 let t=(now-tickerStart)%items.reduce((sum,i)=>sum+i.duration,0);
 for(const i of items){if(t>=i.duration){t-=i.duration;continue}
 const overflow=Math.max(0,i.w-width+2*pad);
 ctx.beginPath();ctx.rect(629,47,width,32);ctx.clip();
 ctx.fillText(i.text,overflow?629+pad-Math.min(overflow,Math.max(0,t-800)*0.065):629+(width-i.w)/2,65);break}
 ctx.restore();
}
function jerseyInk(hex){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
 return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722>0.179?'#000000':'#ffffff';
}
const narrow=window.matchMedia('(max-aspect-ratio: 1/1), (max-width: 700px)');
const strips=[[625,0],[421,625],[625,1046]].map(([width,x])=>{
 const c=document.createElement('canvas');c.width=width;c.height=80;c.className='compact-strip';$('frame').append(c);return {c,x,width,context:c.getContext('2d')};
});
function cplRibbon(s){
 const now=performance.now(),card=currentCard(s),side=sideCards.has(s.card?.title)&&s.inningsStarted!==false?s.card:null;
 const reversed=(s.batting||s.team1)===s.team2,ink='#211641',colors=['#50e6ed','#ffcf13'].map((fallback,i)=>/^#[0-9a-f]{6}$/i.test(s.jerseyColors?.[i])?s.jerseyColors[i]:fallback);
 const left=colors[reversed?1:0],right=colors[reversed?0:1],leftInk=jerseyInk(left),sideInk=jerseyInk(right);
 const band=(x,w,color)=>{ctx.fillStyle=color;ctx.fillRect(x,0,w,80)};
 band(0,625,left);band(625,421,'#fff');band(1046,625,right);
 for(const [x,color,dir] of [[625,left,1],[1046,right,-1]]){ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(x+dir*34,40,x,80);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.stroke()}
 txt(s.batting||s.team1,0,40,174,20,leftInk);
 for(const [idx,y] of [[1,22],[2,58]]){
 const [r,b]=String(s['live-bat'+idx+'stat']||'0 0').trim().split(/\s+/);
 txt(s['live-bat'+idx],175,y,290,23,leftInk,'left');if(idx===1)txt('»',464,y,32,25,leftInk);
 txt(r,500,y,54,25,leftInk);txt(b,558,y,50,18,leftInk)}
 const event=centerEvents.has(card?.title);
 if(event){
 const key=card.title+'|'+card.token;if(key!==animationKey){animationKey=key;animationStart=now}
 const progress=Math.min(1,(now-animationStart)/420),value=card.title.endsWith(' ANIMATION')?card.title.split(' ')[0]:card.rows[0][0];
 ctx.save();ctx.beginPath();ctx.rect(630,0,410,80);ctx.clip();
 ctx.translate(835,40);ctx.scale(.3+.7*progress,0.55+.45*progress);ctx.translate(-835,-40);
 for(const offset of [-1,1]){ctx.globalAlpha=.22*(1-progress);txt(value,638+offset*50*(1-progress),40,394,60,'#6d40af')}
 ctx.globalAlpha=1;txt(value,638,40,394,60,'#6839bc');ctx.restore();
 }else{animationKey='';txt(s.batting||s.team1,640,25,120,17,ink);txt(s['live-total'],758,25,155,38,ink);txt(s['live-overs'],914,25,117,19,ink);ribbonTicker(s.ticker?.length?s.ticker:['RUN RATE · '+s.rate],now)}

 if(side||s.chase){
 let rows=side?.rows||[];if((!side||['NEED RUN','TARGET 2'].includes(side.title))&&s.chase)rows=[['TO WIN',s.chase[0]],['BALLS',s.chase[1]]];
 const width=452/Math.max(1,rows.length);
 rows.forEach(([label,value],i)=>{const x=1054+i*width;txt(label,x,21,width,17,sideInk);txt(value,x,56,width,24,sideInk)});
 }else{txt(s['live-bowl'],1056,21,270,22,sideInk,'left');txt(s['live-bowlstat'],1325,21,178,21,sideInk);
 (s.deliveries||[]).filter(Boolean).slice(-8).forEach((v,i)=>{const x=1070+i*36;ctx.beginPath();ctx.arc(x,58,14,0,2*Math.PI);ctx.fillStyle=v==='W'?'#bc1632':v==='4'?'#218547':v==='6'?'#8153b0':'#fff';ctx.fill();txt(v,x-14,58,28,14,['W','4','6'].includes(v)?'#fff':ink)})}
 txt(s.bowling||s.team2,1514,40,154,18,sideInk);
 if(narrow.matches)for(const {context,x,width} of strips)context.drawImage(canvas,x,0,width,80,0,0,width,80);
}
function separateCard(s){
 const c=currentCard(s);return s.scoreVisible!==false&&s.inningsStarted!==false&&(sideCards.has(c?.title)||centerEvents.has(c?.title))?null:c;
}
function currentCard(s){
 const seq=s.events;
 if((root.dataset.theme==='cpl'||root.dataset.theme==='theme2')&&seq){
  let elapsed=Date.now()-seq.start;
  for(const [i,c] of seq.cards.entries()){
   const duration=centerEvents.has(c.title)?2200:4500;
   if(elapsed>=0&&elapsed<duration)return {...c,token:seq.start+'-'+i};
   elapsed-=duration;
  }
 }
 return s.card;
}
let themeTwoPhase=0;
setInterval(()=>{if(latest&&!root.hidden&&root.dataset.theme==='theme2'){themeTwoPhase++;renderThemeTwo($('theme-two-bar'),latest,themeTwoPhase)}},4500);
function draw(s){if(!s||(!ready&&root.dataset.theme!=='theme2'))return;root.hidden=!!s.hidden;$('frame').hidden=s.inningsStarted===false?root.dataset.theme!=='theme2':s.scoreVisible===false;if(root.dataset.theme==='theme2'){renderThemeTwo($('theme-two-bar'),s,themeTwoPhase);renderCard(currentCard(s));return}ctx.clearRect(0,0,1671,80);ctx.drawImage(bg,0,0); // clear the reference's baked-in arrows and delivery circles with matching background patches
ctx.drawImage(bg,410,0,40,80,445,0,35,80);ctx.drawImage(bg,1290,39,40,32,1098,39,197,32);
team(s.team1,65,166);team(s.team2,1452,175);const bat=(name,stat,y)=>{const [r,b]=String(stat||'0 0').trim().split(/\s+/);txt(name,248,y,195,23,'#fff','left');txt(r,480,y,50,29);txt(b,537,y,36,19)};bat(s['live-bat1'],s['live-bat1stat'],20);bat(s['live-bat2'],s['live-bat2stat'],56);txt('»',448,20,28,24);txt(String(s['live-batting']||'').slice(0,3)+' -',638,28,125,18,'#6540d4');txt(s['live-total'],768,25,130,34,'#111');txt(String(s['live-overs']||'').split('/')[0].trim()+' OVERS',901,28,140,19,'#6540d4');txt('RUN RATE '+s.rate,740,59,210,21,'#111','center','normal');txt(s['live-bowl'],1100,20,210,23,'#fff','left');const [fig,ov]=String(s['live-bowlstat']||'0-0 0.0').trim().split(/\s+/);txt(fig,1333,20,78,29);txt(ov,1413,23,40,19);const deliveries=Array.isArray(s.deliveries)?s.deliveries.slice(-8):[];for(let i=0;i<8;i++){const x=1113+i*28;ctx.beginPath();ctx.arc(x,55,11.5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();txt(deliveries[i]||'',x-11,55,22,13,'#222')}
if(root.dataset.theme==='cpl'){cplRibbon(s);renderCard(separateCard(s))}else renderCard(currentCard(s));}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n}
function lines(rows){const box=el('div','lines');for(const row of rows||[]){const line=el('div','line');for(const v of row)line.append(el('span','',v));box.append(line)}return box}
function svgNode(tag,attrs,text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n}
function renderWagon(c){const box=el('div','chart-body'),svg=svgNode('svg',{viewBox:'0 0 600 270',role:'img','aria-label':'Manually entered wagon wheel directional runs'}),cx=300,cy=135,values=c.values.map(Number),max=Math.max(1,...values);svg.append(svgNode('circle',{cx,cy,r:95,fill:'#276c42',stroke:'#ffffff80','stroke-width':2}),svgNode('circle',{cx,cy,r:54,fill:'none',stroke:'#ffffff50','stroke-dasharray':'4 4'}),svgNode('rect',{x:292,y:119,width:16,height:32,fill:'#e2c5a0',rx:2}));values.forEach((v,i)=>{const a=-Math.PI/2+i*Math.PI/4,x=cx+Math.cos(a)*94,y=cy+Math.sin(a)*94,tx=cx+Math.cos(a)*115,ty=cy+Math.sin(a)*115;svg.append(svgNode('line',{x1:cx,y1:cy,x2:x,y2:y,stroke:'#ffffff40','stroke-width':1}));if(v>0)svg.append(svgNode('line',{x1:cx,y1:cy,x2:cx+Math.cos(a)*(20+74*v/max),y2:cy+Math.sin(a)*(20+74*v/max),stroke:'#ffdd64','stroke-width':Math.min(10,2+8*v/max),'stroke-linecap':'round'}));svg.append(svgNode('text',{x:tx,y:ty+4,'text-anchor':Math.abs(Math.cos(a))<.1?'middle':Math.cos(a)>0?'start':'end'},c.labels[i]+' '+v))});box.append(svg);return box}
function renderChart(c){if(c.type==='wagon')return renderWagon(c);const box=el('div','chart-body'),svg=svgNode('svg',{viewBox:'0 0 600 180',role:'img','aria-label':c.type==='line'?'Cumulative runs by over':'Runs per over'}),values=c.values.map(Number),max=Math.max(1,...values),step=540/Math.max(1,values.length),y=v=>145-v/max*120;for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);svg.append(svgNode('line',{x1:40,x2:580,y1:yy,y2:yy,class:'chart-grid'}),svgNode('text',{x:34,y:yy+4,'text-anchor':'end'},Math.round(v)))}const points=[];values.forEach((v,i)=>{const x=40+step*(i+.5),yy=y(v);points.push([x,yy]);if(c.type==='bar')svg.append(svgNode('rect',{x:x-step*.32,y:yy,width:step*.64,height:145-yy,rx:2,class:'chart-bar'}));if(values.length<=12||i%Math.ceil(values.length/12)===0||i===values.length-1)svg.append(svgNode('text',{x,y:160,'text-anchor':'middle',class:'chart-label'},c.first+i));});if(c.type==='line'){svg.append(svgNode('polyline',{points:points.map(x=>x.join(',')).join(' '),class:'chart-line'}));for(const [x,y] of points)svg.append(svgNode('circle',{cx:x,cy:y,r:3,class:'chart-dot'}))}svg.append(svgNode('text',{x:310,y:176,'text-anchor':'middle'},'OVER'));box.append(svg);return box}
function renderCard(c){const g=$('graphic');if(!c){g.hidden=true;lastCardKey='';lastCardData='';clearTimeout(eventTimer);return}const kind=c.kind||(/ANIMATION|FREE HIT|^OUT$|^NOT OUT$/.test(c.title)?'event':'stat'),key=c.title+'|'+(c.token??''),data=JSON.stringify(c);if(key===expiredEvent&&kind==='event'){g.hidden=true;return}if(key===lastCardKey&&data===lastCardData){g.hidden=false;return}const changed=key!==lastCardKey;lastCardKey=key;lastCardData=data;g.hidden=false;g.className=kind;g.dataset.title=c.title;g.replaceChildren(el('h2','',c.title));if(kind==='event'){const [v,label]=c.rows?.[0]||[c.title,''];g.append(el('div','event-value'+(String(v).length>3?' long':''),v));if(label)g.append(el('div','event-label',label));if(changed){clearTimeout(eventTimer);eventTimer=setTimeout(()=>{expiredEvent=key;if(lastCardKey===key)g.hidden=true},4500)}}else if(kind==='profile'&&c.profile){const p=c.profile,body=el('div','profile-body'),info=el('div','profile-info');let portrait=el('div','portrait',String(p.name||'?').slice(0,1).toUpperCase());if(typeof p.photo==='string'&&p.photo.length<=16000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo)){portrait=el('img','portrait');portrait.src=p.photo;portrait.alt='Player photo'}info.append(el('h3','',p.name),el('p','',[p.team,p.role].filter(Boolean).join(' · ')),lines(c.rows));body.append(portrait,info);g.append(body)}else if(kind==='squad'&&Array.isArray(c.squads)){const body=el('div','squad-body');for(const team of c.squads){const t=el('section','squad-team'),ol=el('ol');for(const name of team.players||[])ol.append(el('li','',name));t.append(el('h3','',team.team),ol);body.append(t)}g.append(body)}else{if(kind==='chart'&&c.chart?.values?.length)g.append(renderChart(c.chart));g.append(lines(c.rows))}if(changed){void g.offsetWidth;g.classList.add('enter')}}
setInterval(()=>{if(latest&&!root.hidden&&root.dataset.theme==='cpl'){
 if(!$('frame').hidden)cplRibbon(latest);renderCard(separateCard(latest));
}else if(latest&&!root.hidden&&root.dataset.theme==='theme2'){renderCard(currentCard(latest))}},40);
bg.decode().then(()=>{ready=true;draw(latest)}).catch(()=>{});async function poll(){try{const r=await fetch(url,{cache:'no-store'});if(r.ok){if(!(r.headers.get('content-type')||'').includes('application/json'))throw Error('API unavailable');const d=await r.json();if(!d||!Number.isInteger(d.revision))throw Error('Invalid score response');root.dataset.theme=d.renderer||'reference';lastGood=Date.now();if(d.revision!==revision){revision=d.revision;latest=d.renderer==='theme2'?themeTwoScore(d.score):d.score;if(latest)draw(latest);else{root.hidden=true;renderCard(null)}}}else if(r.status===404||r.status===403){root.hidden=true;revision=-1;latest=null;renderCard(null)}else if(Date.now()-lastGood>5000){root.hidden=true;revision=-1}}catch{if(Date.now()-lastGood>5000){root.hidden=true;revision=-1}}finally{setTimeout(poll,latest?750:1500)}}poll();})();
