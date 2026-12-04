(()=>{const $=id=>document.getElementById(id),root=$('broadcast-output'),canvas=$('bar'),ctx=canvas.getContext('2d'),bg=new Image();bg.src='assets/images/reference-clean.png';const id=new URLSearchParams(location.search).get('id');if(!/^[a-f0-9]{32}$/.test(id||''))return;const url=new URL('/.netlify/functions/app',location.href);url.searchParams.set('id',id);let revision=-1,ready=false,latest=null,lastCardKey="",lastCardData="",eventTimer=0,expiredEvent="",lastGood=0;
function txt(v,x,y,w,size,color='#fff',align='center',weight='bold'){ctx.save();ctx.beginPath();ctx.rect(x,0,w,80);ctx.clip();ctx.fillStyle=color;ctx.font=`${weight} ${root.dataset.theme==='cpl'?Math.round(size*1.14):size}px Arial`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(v??'').toUpperCase(),align==='left'?x+3:x+w/2,y,w-4);ctx.restore()}
function team(v,x,w,color="#fff"){const a=String(v||'').toUpperCase().split(/\s+/);if(a.length===1){txt(a[0],x,40,w,20,color);return}const split=Math.ceil(a.length/2);txt(a.slice(0,split).join(' '),x,25,w,19,color);txt(a.slice(split).join(' '),x,55,w,19,color)}
const sideCards=new Set(['TIMELINE','PROJECTED SCORE','NEED RUN','TARGET','TARGET 2','THIS STAGE','PARTNERSHIP 2','CRR','RR','EXTRA','INNINGS SIX','INNINGS FOUR']);
const centerEvents=new Set(['BOUNDARY','DELIVERY','WICKET','FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION','FREE HIT','OUT','NOT OUT','PENDING','HAT-TRICK BALL']);
let tickerKey='',tickerStart=0,animationKey='',animationStart=0;
function ribbonTicker(lines,now,selection){
 const key=selection||'auto';if(key!==tickerKey){tickerKey=key;tickerStart=now}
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
 const now=performance.now(),card=currentCard(s),side=s.card?.kind!=='scoreboard-info'&&sideCards.has(s.card?.title)&&s.inningsStarted!==false?s.card:null;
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
 const event=centerEvents.has(card?.title)&&!animationEvent(card);
 if(event){
 const key=card.title+'|'+card.token;if(key!==animationKey){animationKey=key;animationStart=now}
 const progress=Math.min(1,(now-animationStart)/420),value=card.title.endsWith(' ANIMATION')?card.title.split(' ')[0]:card.rows[0][0];
 ctx.save();ctx.beginPath();ctx.rect(630,0,410,80);ctx.clip();
 ctx.translate(835,40);ctx.scale(.3+.7*progress,0.55+.45*progress);ctx.translate(-835,-40);
 for(const offset of [-1,1]){ctx.globalAlpha=.22*(1-progress);txt(value,638+offset*50*(1-progress),40,394,60,'#6d40af')}
 ctx.globalAlpha=1;txt(value,638,40,394,60,'#6839bc');ctx.restore();
 }else{animationKey='';txt(s.batting||s.team1,640,25,120,17,ink);txt(s['live-total'],758,25,155,38,ink);txt(s['live-overs'],914,25,117,19,ink);ribbonTicker(themeTwoMessages(s),now,s.card?.kind==='scoreboard-info'?s.card.title:'auto')}

 if(!s.ballSpeed&&(side||s.chase)){
 let rows=side?.rows||[];if((!side||['NEED RUN','TARGET 2'].includes(side.title))&&s.chase)rows=[['TO WIN',s.chase[0]],['BALLS',s.chase[1]]];
 const width=452/Math.max(1,rows.length);
 rows.forEach(([label,value],i)=>{const x=1054+i*width;txt(label,x,21,width,17,sideInk);txt(value,x,56,width,24,sideInk)});
 }else{txt(s['live-bowl'],1056,21,270,22,sideInk,'left');txt(s.ballSpeed?s.ballSpeed+' KM/H':s['live-bowlstat'],1325,21,178,21,sideInk);
 (s.deliveries||[]).filter(Boolean).slice(-8).forEach((v,i)=>{const x=1070+i*36;ctx.beginPath();ctx.arc(x,58,16,0,2*Math.PI);ctx.fillStyle=v==='W'?'#bc1632':v==='4'?'#218547':v==='6'?'#218547':'#fff';ctx.fill();txt(v,x-14,58,28,14,['W','4','6'].includes(v)?'#fff':ink)})}
 txt(s.bowling||s.team2,1514,40,154,18,sideInk);
 if(narrow.matches)for(const {context,x,width} of strips)context.drawImage(canvas,x,0,width,80,0,0,width,80);
}
function separateCard(s){
 const c=currentCard(s);if(c?.kind==='scoreboard-info')return null;if(replacements.has(c?.title)||c?.title==='PENDING'||animationEvent(c))return c;return s.scoreVisible!==false&&s.inningsStarted!==false&&(sideCards.has(c?.title)||centerEvents.has(c?.title))?null:c;
}
function currentCard(s){
 if(s.customText)return null;
 const seq=s.events;
 if(seq){
  let elapsed=Date.now()-seq.start;
  for(const [i,c] of seq.cards.entries()){
   const duration=c.milestoneEvent?6000:['WICKET','BOUNDARY','FREE HIT','FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION'].includes(c.title)?4450:centerEvents.has(c.title)?2200:4500;
   if(elapsed>=0&&elapsed<duration)return {...c,token:c.token??(seq.start+'-'+i)};
   elapsed-=duration;
  }
 }
 return s.card?.kind==='fireworks'&&Date.now()>=s.card.expiresAt?null:s.card;
}
let themeTwoPhase=0;
setInterval(()=>{if(latest&&!root.hidden){themeTwoPhase++;if(root.dataset.theme==='theme2')renderThemeTwo($('theme-two-bar'),latest,themeTwoPhase);else if(root.dataset.theme!=='cpl')draw(latest)}},4500);
const replacements=new Set(['BATT SUMMARY','BATT SUMMARY 2','BOWL SUMMARY','BOWL SUMMARY 2','MATCH SUMMARY','TEAM VS TEAM','PHO-TEAM 1','PHO-TEAM 2','2 TEAM XI','LAST WICKET','TOP RUN SCORER','TOP WICKET TAKER','PARTNERSHIP','MILESTONE','BOWLER STATS','BATTING STATS','TARGET','NEED RUN','LINE','BAR','LAST DISMISSAL','BATTING MILESTONE','FIVE-WICKET HAUL','BOWLING MILESTONE','TEAM MILESTONE','TOUR BOUNDARIES','WINFIRE','POINT TABLE','WEATHER']);let mediaToken='',logoToken='',textToken='',mediaFinished=false;function mediaUrl(key){return '/.netlify/functions/broadcast-media?id='+encodeURIComponent(id)+'&key='+encodeURIComponent(key)}function updateTickerSpeed(t){const track=t.querySelector('.news-track'),span=track.firstElementChild;if(!t.classList.contains('scroll'))return;const width=track.clientWidth, distance=width+span.getBoundingClientRect().width;span.style.animationDuration=Math.max(6,distance/Math.max(1,width)*12)+'s'}
window.addEventListener('resize',()=>updateTickerSpeed($('broadcast-text')));document.fonts?.ready.then(()=>updateTickerSpeed($('broadcast-text')));
function drawExtras(s){const t=$('broadcast-text'),v=$('broadcast-media'),l=$('broadcast-logo'),speed=$('broadcast-speed'),text=String(s.customText||'').toUpperCase(),tk=text+'|'+!!s.textScroll;t.hidden=!text;if(tk!==textToken){textToken=tk;t.classList.toggle('scroll',!!s.textScroll);t.querySelector('.news-track span').textContent=text;updateTickerSpeed(t)}speed.hidden=true;speed.textContent='';l.hidden=!s.logoKey;if(s.logoKey!==logoToken){logoToken=s.logoKey;if(logoToken)l.src=mediaUrl(logoToken);else l.removeAttribute('src')}syncMedia(s.mediaPlay,v);}
function syncMedia(m,v){const k=m?m.key+'|'+m.token:'';if(k===mediaToken)return;mediaToken=k;mediaFinished=false;v.onloadedmetadata=v.onseeked=v.onended=v.ontimeupdate=v.onerror=null;v.pause();v.hidden=true;v.removeAttribute('src');v.load();if(!m)return;const replay=m.kind==='replay',start=replay?Math.max(0,Number(m.startOffset)||0):0,end=start+10;const valid=()=>mediaToken===k;const finish=()=>{if(valid()){mediaFinished=true;v.pause();v.hidden=true;if(typeof BroadcastChannel==='function'){const channel=new BroadcastChannel('cricoverlay.media.finished');channel.postMessage({key:m.key,token:m.token});channel.close()}}};const play=()=>{if(!valid()||mediaFinished)return;v.playbackRate=replay?0.5:1;v.hidden=false;v.play().catch(()=>{if(!replay&&valid()){v.muted=true;v.play().catch(finish)}else finish()})};v.muted=replay;v.autoplay=false;v.defaultPlaybackRate=replay?0.5:1;v.playbackRate=v.defaultPlaybackRate;v.onended=finish;v.onerror=finish;v.ontimeupdate=()=>{if(replay&&v.currentTime>=end)finish()};v.onloadedmetadata=()=>{if(!valid())return;if(replay&&start>0.02){v.onseeked=()=>{v.onseeked=null;play()};try{v.currentTime=start}catch{finish()}}else play()};v.src=mediaUrl(m.key);}

function syncFrame(s){const c=currentCard(s);$('frame').hidden=!!s.customText||replacements.has(c?.title)||c?.title==='PENDING'||['wicket','four','six','freehit','hattrick','out','notout'].includes(animationEvent(c))||(s.inningsStarted===false?root.dataset.theme!=='theme2':s.scoreVisible===false);root.classList.toggle('ticker-without-score',$('frame').hidden)}
function draw(s){if(!s||(!ready&&root.dataset.theme!=='theme2'))return;root.hidden=!!s.hidden;if(s.hidden)syncWicketAnimation(null);drawExtras(s);syncFrame(s);if(root.dataset.theme==='theme2'){renderThemeTwo($('theme-two-bar'),s,themeTwoPhase);renderCard(currentCard(s));return}ctx.clearRect(0,0,1671,80);ctx.drawImage(bg,0,0); // clear the reference's baked-in arrows and delivery circles with matching background patches
ctx.drawImage(bg,410,0,40,80,445,0,35,80);ctx.drawImage(bg,1290,39,40,32,1098,39,197,32);
if(s.customTeamColors){for(const [i,x,w] of [[0,65,166],[1,1452,175]]){const color=s.jerseyColors?.[i];if(/^#[0-9a-f]{6}$/i.test(color||'')){ctx.fillStyle=color;ctx.fillRect(x,0,w,80)}}}team(s.team1,65,166,s.customTeamColors&&s.jerseyColors?.[0]?jerseyInk(s.jerseyColors[0]):'#fff');team(s.team2,1452,175,s.customTeamColors&&s.jerseyColors?.[1]?jerseyInk(s.jerseyColors[1]):'#fff');const bat=(name,stat,y)=>{const [r,b]=String(stat||'0 0').trim().split(/\s+/);txt(name,248,y,195,23,'#fff','left');txt(r,480,y,50,29);txt(b,537,y,36,19)};bat(s['live-bat1'],s['live-bat1stat'],20);bat(s['live-bat2'],s['live-bat2stat'],56);txt('»',448,20,28,24);txt(String(s['live-batting']||'').slice(0,3)+' -',638,28,125,18,'#6540d4');txt(s['live-total'],768,25,130,34,'#111');txt(String(s['live-overs']||'').split('/')[0].trim()+' OVERS',901,28,140,19,'#6540d4');const messages=themeTwoMessages(s);ribbonTicker(messages,performance.now(),s.card?.kind==='scoreboard-info'?s.card.title:'auto');txt(s['live-bowl'],1100,20,210,23,'#fff','left');const [fig,ov]=String(s['live-bowlstat']||'0-0 0.0').trim().split(/\s+/);if(s.ballSpeed)txt(s.ballSpeed+' KM/H',1312,20,141,23);else{txt(fig,1333,20,78,29);txt(ov,1413,23,40,19);}const deliveries=Array.isArray(s.deliveries)?s.deliveries.slice(-8):[];for(let i=0;i<8;i++){const x=1113+i*28;ctx.beginPath();ctx.arc(x,55,13,0,Math.PI*2);const v=deliveries[i]||'';ctx.fillStyle=v==='W'?'#bc1632':['4','6'].includes(v)?'#218547':'#fff';ctx.fill();txt(v,x-13,55,26,13,['W','4','6'].includes(v)?'#fff':'#222')}
if(root.dataset.theme==='cpl'){cplRibbon(s);renderCard(separateCard(s))}else renderCard(currentCard(s));}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text).toUpperCase();return n}
function lines(rows){const box=el('div','lines');for(const row of rows||[]){const line=el('div','line');for(const v of row)line.append(el('span','',v));box.append(line)}return box}
function svgNode(tag,attrs,text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=String(text).toUpperCase();return n}

function renderFieldGraphic(c){const wagon=c.kind==='wagon-3d',svg=svgNode('svg',{viewBox:wagon?'0 0 760 590':'0 0 320 320',role:'img','aria-label':wagon?'Animated boundary trajectories':'Fielding player positions'}),cx=wagon?380:160,cy=wagon?280:160,rx=wagon?266:148,ry=wagon?194:148;
 const add=(tag,a,t)=>{const n=svgNode(tag,a,t);svg.append(n);return n};
 if(wagon){
  // A projected oval outfield with a mown surface, rope, pitch and wickets.
  const defs=add('defs',{}),gradient=svgNode('radialGradient',{id:'wagon-grass',cx:'46%',cy:'30%',r:'72%'});
  for(const [offset,color] of [['0%','#80b957'],['55%','#51963d'],['100%','#28652f']])gradient.append(svgNode('stop',{offset,'stop-color':color}));
  const clip=svgNode('clipPath',{id:'wagon-turf-clip'});clip.append(svgNode('ellipse',{cx,cy,rx:rx+22,ry:ry+12}));defs.append(gradient,clip);
  // High drone perspective: a continuous 360-degree stadium bowl, no cutaway.
  const oval=(r)=>({cx,cy,rx:r,ry:r*.73});
  add('ellipse',{...oval(368),cy:cy+5,fill:'#253a42',stroke:'#71838b','stroke-width':2});
  add('ellipse',{...oval(363),fill:'#dbe4e6',stroke:'#82959e','stroke-width':2});
  for(let i=0;i<72;i++){const a=i*Math.PI/36;add('line',{x1:cx+Math.cos(a)*349,y1:cy+Math.sin(a)*349*.73,x2:cx+Math.cos(a)*362,y2:cy+Math.sin(a)*362*.73,stroke:'#8a9da6','stroke-width':1});}
  add('ellipse',{...oval(349),fill:'#263943',stroke:'#526875','stroke-width':2});
  for(let tier=0;tier<5;tier++){
   const r=345-tier*7;
   add('ellipse',{...oval(r),fill:tier%2?'#526a79':'#71838b',stroke:'#b2bdbe','stroke-width':.8});
   for(let j=0;j<160;j++){if(j%16<2)continue;const a=2*Math.PI*j/160;add('circle',{cx:cx+Math.cos(a)*(r-3),cy:cy+Math.sin(a)*(r-3)*.73,r:1.3,fill:['#e4e0cf','#bd8054','#93b8d2','#34454f','#d9b75e'][(j*7+tier*3)%5]});}
  }
  // Radial aisles across the seating bowl.
  for(let j=0;j<20;j++){const a=2*Math.PI*j/20;add('line',{x1:cx+Math.cos(a)*311,y1:cy+Math.sin(a)*311*.73,x2:cx+Math.cos(a)*349,y2:cy+Math.sin(a)*349*.73,stroke:'#d3d9d7','stroke-width':2.5});}
  add('ellipse',{...oval(312),fill:'#478c38',stroke:'#e2e3d6','stroke-width':3});
  add('ellipse',{cx,cy:cy+10,rx:rx+22,ry:ry+12,fill:'#397b30'});
  add('ellipse',{cx,cy,rx:rx+22,ry:ry+12,fill:'url(#wagon-grass)',stroke:'#244e2b','stroke-width':2});
  const turf=add('g',{'clip-path':'url(#wagon-turf-clip)'});
  for(let i=-8;i<=8;i++)turf.append(svgNode('path',{d:`M${cx+i*44-100} ${cy-220} l44 0 260 440 -44 0Z`,fill:i%2?'#d0eaa0':'#164a25',opacity:i%2?.14:.13}));
  add('ellipse',{cx,cy,rx,ry,fill:'none',stroke:'#294f28','stroke-width':5,opacity:.55});
  add('ellipse',{cx,cy,rx,ry,fill:'none',stroke:'#f7f5de','stroke-width':2.5});
  // Keep the boundary rope and pitch creases; no inner white ring.
  const zones=[['STRAIGHT',380,109],['LONG OFF',520,158],['COVER',590,230],['POINT',590,306],['THIRD MAN',508,417],['FINE LEG',252,417],['SQUARE LEG',180,306],['MIDWICKET',192,185]];
  for(const [name,x,y] of zones)add('text',{x,y,'text-anchor':'middle',fill:'#ffffff','font-size':13,'font-weight':700},name);
  for(const [name,x] of [['LEG SIDE / ON SIDE',220],['OFF SIDE',540]])add('text',{x,y:272,'text-anchor':'middle',fill:'#ffffff','font-size':17,'font-weight':700},name);
  add('path',{d:`M${cx-15} ${cy-34} H${cx+15} L${cx+21} ${cy+34} H${cx-21}Z`,fill:'#c8ae79',stroke:'#a68d5d','stroke-width':1});
  add('path',{d:`M${cx-12} ${cy-30} H${cx+12} L${cx+17} ${cy+30} H${cx-17}Z`,fill:'#dfc799',opacity:.75});
  for(const y of [cy-23,cy+23]){add('path',{d:`M${cx-23} ${y} H${cx+23} M${cx-12} ${y-5} V${y+5} M${cx+12} ${y-5} V${y+5}`,stroke:'#fff','stroke-width':1.4,fill:'none'});}
  for(const y of [cy-29,cy+29]){for(const dx of [-3,0,3])add('line',{x1:cx+dx,y1:y,x2:cx+dx,y2:y-8,stroke:'#fff6d5','stroke-width':1.7});add('line',{x1:cx-4,y1:y-8,x2:cx+4,y2:y-8,stroke:'#fff6d5','stroke-width':1.5});}
 }else{add('ellipse',{cx,cy,rx,ry,fill:'#155B38',stroke:'#FFBD78','stroke-width':2});for(let i=1;i<6;i++)add('ellipse',{cx,cy,rx:rx*i/6,ry:ry*i/6,fill:'none',stroke:i%2?'#ffffff14':'#ffffff09','stroke-width':wagon?15:8});add('ellipse',{cx,cy,rx:rx*.55,ry:ry*.55,fill:'none',stroke:'#ffffff90','stroke-dasharray':'5 5'});add('rect',{x:cx-10,y:cy-(wagon?28:25),width:20,height:wagon?56:50,fill:'#d8bd8b',stroke:'#fff','stroke-width':1});}
 if(wagon){const shots=(c.shots||[]);for(const [i,s] of shots.entries()){const a=([0,45,75,100,145,215,270,310][s.direction]??0)*Math.PI/180,far=s.runs===6?1.12:1,x=cx+Math.sin(a)*rx*far,y=cy-Math.cos(a)*ry*far;const path=s.runs===6?`M${cx} ${cy} Q${(cx+x)/2} ${Math.max(12,Math.min(cy,y)-125)} ${x} ${y}`:`M${cx} ${cy} L${x} ${y}`;const line=add('path',{d:path,fill:'none',stroke:s.runs===6?'#FFBD78':'#65e6ff','stroke-width':3,'stroke-linecap':'round',filter:'drop-shadow(0px 1px 1px #183c25)',class:i===shots.length-1?'field-shot-new':''});if(i===shots.length-1){line.setAttribute('pathLength','1');}add('circle',{cx:x,cy:y,r:4,fill:s.runs===6?'#FFBD78':'#65e6ff'});}add('text',{x:380,y:574,'text-anchor':'middle',fill:'white','font-size':18},`FOURS ${shots.filter(s=>s.runs===4).length}   |   SIXES ${shots.filter(s=>s.runs===6).length}`);
 }else{for(const [i,p] of (c.positions||[]).entries()){const x=cx+p.x*rx*.92,y=cy+p.y*ry*.92;add('circle',{cx:x,cy:y,r:8,fill:'#FFBD78',stroke:'#092F22','stroke-width':1});add('text',{x,y:y+3,'text-anchor':'middle',fill:'#092F22','font-size':9},i+1);const name=String(p.name||'').split(/\s+/).at(-1).slice(0,12);add('text',{x:Math.max(30,Math.min(290,x)),y:y<30?y+22:y-12,'text-anchor':'middle',fill:'white','font-size':11,stroke:'#092F22','stroke-width':2,'paint-order':'stroke'},name);}}
 return svg;}

function renderWagon(c){const box=el('div','chart-body'),svg=svgNode('svg',{viewBox:'0 0 600 270',role:'img','aria-label':'Manually entered wagon wheel directional runs'}),cx=300,cy=135,values=c.values.map(Number),max=Math.max(1,...values);svg.append(svgNode('circle',{cx,cy,r:95,fill:'#276c42',stroke:'#ffffff80','stroke-width':2}),svgNode('circle',{cx,cy,r:54,fill:'none',stroke:'#ffffff50','stroke-dasharray':'4 4'}),svgNode('rect',{x:292,y:119,width:16,height:32,fill:'#e2c5a0',rx:2}));values.forEach((v,i)=>{const a=-Math.PI/2+i*Math.PI/4,x=cx+Math.cos(a)*94,y=cy+Math.sin(a)*94,tx=cx+Math.cos(a)*115,ty=cy+Math.sin(a)*115;svg.append(svgNode('line',{x1:cx,y1:cy,x2:x,y2:y,stroke:'#ffffff40','stroke-width':1}));if(v>0)svg.append(svgNode('line',{x1:cx,y1:cy,x2:cx+Math.cos(a)*(20+74*v/max),y2:cy+Math.sin(a)*(20+74*v/max),stroke:'#ffdd64','stroke-width':Math.min(10,2+8*v/max),'stroke-linecap':'round'}));svg.append(svgNode('text',{x:tx,y:ty+4,'text-anchor':Math.abs(Math.cos(a))<.1?'middle':Math.cos(a)>0?'start':'end'},c.labels[i]+' '+v))});box.append(svg);return box}
function renderChart(c){if(c.type==='wagon')return renderWagon(c);const box=el('div','chart-body'),svg=svgNode('svg',{viewBox:'0 0 600 180',role:'img','aria-label':c.type==='line'?'Cumulative runs by over':'Runs per over'}),values=c.values.map(Number),max=Math.max(1,...values),step=540/Math.max(1,values.length),y=v=>145-v/max*120;for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);svg.append(svgNode('line',{x1:40,x2:580,y1:yy,y2:yy,class:'chart-grid'}),svgNode('text',{x:34,y:yy+4,'text-anchor':'end'},Math.round(v)))}const points=[];values.forEach((v,i)=>{const x=40+step*(i+.5),yy=y(v);points.push([x,yy]);if(c.type==='bar')svg.append(svgNode('rect',{x:x-step*.32,y:yy,width:step*.64,height:145-yy,rx:2,class:'chart-bar'}));if(values.length<=12||i%Math.ceil(values.length/12)===0||i===values.length-1)svg.append(svgNode('text',{x,y:160,'text-anchor':'middle',class:'chart-label'},c.first+i));});if(c.type==='line'){svg.append(svgNode('polyline',{points:points.map(x=>x.join(',')).join(' '),class:'chart-line'}));for(const [x,y] of points)svg.append(svgNode('circle',{cx:x,cy:y,r:3,class:'chart-dot'}))}svg.append(svgNode('text',{x:310,y:176,'text-anchor':'middle'},'OVER'));box.append(svg);return box}
let tourBoundaryState=null,tourBoundarySignature='';const tourBoundaryFrame=$('tour-boundaries-frame');
function sendTourBoundaries(){tourBoundaryFrame.contentWindow?.postMessage({type:'CRICOVERLAY_TOUR_BOUNDARIES',data:tourBoundaryState?{...tourBoundaryState,visible:true}:{visible:false}},location.origin)}
tourBoundaryFrame.addEventListener('load',sendTourBoundaries);
function syncTourBoundaries(c){const next=c?.title==='TOUR BOUNDARIES'?c.tourBoundaries:null;const sig=JSON.stringify(next);if(sig!==tourBoundarySignature){tourBoundarySignature=sig;tourBoundaryState=next;sendTourBoundaries()}return !!next}
let matchupState=null,matchupSignature='';const matchupFrame=$('matchup-frame');function sendMatchup(){matchupFrame.contentWindow?.postMessage({type:'CRICOVERLAY_MATCHUP',data:matchupState?{...matchupState,visible:true}:{visible:false}},location.origin)}matchupFrame.addEventListener('load',sendMatchup);function syncMatchup(c){const next=c?.title==='TEAM VS TEAM'&&c.matchup?c.matchup:null;const sig=JSON.stringify(next);if(sig!==matchupSignature){matchupSignature=sig;matchupState=next;sendMatchup()}return !!next}
let photoXIState=null,photoXISignature='';const photoXIFrame=$('photo-xi-frame');function sendPhotoXI(){photoXIFrame.contentWindow?.postMessage({type:'CRICOVERLAY_PLAYINGXI',data:photoXIState?{...photoXIState,visible:true}:{visible:false}},location.origin)}photoXIFrame.addEventListener('load',sendPhotoXI);function syncPhotoXI(c){const next=['PHO-TEAM 1','PHO-TEAM 2'].includes(c?.title)&&c.photoXI?c.photoXI:null;const sig=JSON.stringify(next);if(sig!==photoXISignature){photoXISignature=sig;photoXIState=next;sendPhotoXI()}return !!next}
let bothXIState=null,bothXISignature='';const bothXIFrame=$('both-xi-frame');function sendBothXI(){bothXIFrame.contentWindow?.postMessage({type:'CRICOVERLAY_BOTHPLAYINGXI',data:bothXIState?{...bothXIState,visible:true}:{visible:false}},location.origin)}bothXIFrame.addEventListener('load',sendBothXI);function syncBothXI(c){const next=c?.title==='2 TEAM XI'&&c.bothXI?c.bothXI:null;const sig=JSON.stringify(next);if(sig!==bothXISignature){bothXISignature=sig;bothXIState=next;sendBothXI()}return !!next}
let bowlingSummaryState=null,bowlingSummarySignature='';const bowlingSummaryFrame=$('bowling-summary-frame');function sendBowlingSummary(){bowlingSummaryFrame.contentWindow?.postMessage({type:'CRICOVERLAY_BOWLINGSUMMARY',data:bowlingSummaryState?{...bowlingSummaryState,visible:true}:{visible:false}},location.origin)}bowlingSummaryFrame.addEventListener('load',sendBowlingSummary);function syncBowlingSummary(c){const next=['BOWL SUMMARY','BOWL SUMMARY 2'].includes(c?.title)&&c.bowlingSummary?c.bowlingSummary:null;const sig=JSON.stringify(next);if(sig!==bowlingSummarySignature){bowlingSummarySignature=sig;bowlingSummaryState=next;sendBowlingSummary()}return !!next}
let battingSummaryState=null,battingSummarySignature='';const battingSummaryFrame=$('batting-summary-frame');function sendBattingSummary(){battingSummaryFrame.contentWindow?.postMessage({type:'CRICOVERLAY_BATTINGSUMMARY',data:battingSummaryState?{...battingSummaryState,visible:true}:{visible:false}},location.origin)}battingSummaryFrame.addEventListener('load',sendBattingSummary);function syncBattingSummary(c){const next=['BATT SUMMARY','BATT SUMMARY 2'].includes(c?.title)&&c.battingSummary?c.battingSummary:null;const sig=JSON.stringify(next);if(sig!==battingSummarySignature){battingSummarySignature=sig;battingSummaryState=next;sendBattingSummary()}return !!next}
let matchSummaryState=null,matchSummarySignature='';const matchSummaryFrame=$('match-summary-frame');function sendMatchSummary(){matchSummaryFrame.contentWindow?.postMessage({type:'CRICOVERLAY_MATCHSUMMARY',data:matchSummaryState?{...matchSummaryState,visible:true}:{visible:false}},location.origin)}matchSummaryFrame.addEventListener('load',sendMatchSummary);function syncMatchSummary(c){const next=c?.title==='MATCH SUMMARY'&&c.matchSummary?c.matchSummary:null;const sig=JSON.stringify(next);if(sig!==matchSummarySignature){matchSummarySignature=sig;matchSummaryState=next;sendMatchSummary()}return !!next}
let manhattanState=null,manhattanSignature='';const manhattanFrame=$('manhattan-frame');
function sendManhattan(){manhattanFrame.contentWindow?.postMessage({type:'CRICOVERLAY_MANHATTAN_CHART',data:manhattanState?{...manhattanState,visible:true}:{visible:false}},location.origin)}
manhattanFrame.addEventListener('load',sendManhattan);
function syncManhattan(c){const next=c?.title==='BAR'&&c.manhattanChart?c.manhattanChart:null;const sig=JSON.stringify(next);if(sig!==manhattanSignature){manhattanSignature=sig;manhattanState=next;sendManhattan()}return !!next}
let wormState=null,wormSignature='';const wormFrame=$('worm-frame');
function sendWorm(){wormFrame.contentWindow?.postMessage({type:'CRICOVERLAY_WORM_CHART',data:wormState?{...wormState,visible:true}:{visible:false}},location.origin)}
wormFrame.addEventListener('load',sendWorm);
function syncWorm(c){const next=c?.title==='LINE'&&c.wormChart?c.wormChart:null;const sig=JSON.stringify(next);if(sig!==wormSignature){wormSignature=sig;wormState=next;sendWorm()}return !!next}
let partnershipState=null,partnershipSignature='';const partnershipFrame=$('partnership-frame');
function sendPartnership(){partnershipFrame.contentWindow?.postMessage({type:'CRICOVERLAY_PARTNERSHIP',data:partnershipState?{...partnershipState,visible:true}:{visible:false}},location.origin)}
partnershipFrame.addEventListener('load',sendPartnership);
function syncPartnership(c){const next=c?.title==='PARTNERSHIP'&&c.partnership?c.partnership:null;const sig=JSON.stringify(next);if(sig!==partnershipSignature){partnershipSignature=sig;partnershipState=next;sendPartnership()}return !!next}
let needRunState=null,needRunSignature='';const needRunFrame=$('need-run-frame');
function sendNeedRun(){needRunFrame.contentWindow?.postMessage({type:'CRICOVERLAY_NEED_RUN',data:needRunState?{...needRunState,visible:true}:{visible:false}},location.origin)}
needRunFrame.addEventListener('load',sendNeedRun);
function syncNeedRun(c){const next=c?.title==='NEED RUN'&&c.needRun?c.needRun:null;const sig=JSON.stringify(next);if(sig!==needRunSignature){needRunSignature=sig;needRunState=next;sendNeedRun()}return !!next}
let targetState=null,targetSignature='';const targetFrame=$('target-frame');
function sendTarget(){targetFrame.contentWindow?.postMessage({type:'CRICOVERLAY_TARGET_CARD',data:targetState?{...targetState,visible:true}:{visible:false}},location.origin)}
targetFrame.addEventListener('load',sendTarget);
function syncTarget(c){const next=c?.title==='TARGET'&&c.targetCard?c.targetCard:null;const sig=JSON.stringify(next);if(sig!==targetSignature){targetSignature=sig;targetState=next;sendTarget()}return !!next}
let lastWicketState=null,lastWicketSignature='';const lastWicketFrame=$('last-wicket-frame');
function sendLastWicket(){lastWicketFrame.contentWindow?.postMessage({type:'CRICOVERLAY_LASTWICKET',data:lastWicketState?{...lastWicketState,command:'show',visible:true}:{command:'hide',visible:false}},location.origin)}
lastWicketFrame.addEventListener('load',sendLastWicket);
function syncLastWicket(c){const next=['LAST WICKET','LAST DISMISSAL'].includes(c?.title)&&c.lastWicket?.lastWicket?c.lastWicket:null;const sig=JSON.stringify(next);if(sig!==lastWicketSignature){lastWicketSignature=sig;lastWicketState=next;sendLastWicket()}return !!next}
function renderLeader(c){
 const p=c.leader,body=el('div','leader-body');if(!p){body.append(el('div','leader-empty','NO RECORDED DATA YET'));return body}
 const n=v=>Number(v)||0,bat=c.title==='TOP RUN SCORER',main=el('div','leader-main'),identity=el('div','leader-identity'),score=el('div','leader-score');
 identity.append(el('div','leader-name',p.name),el('div','leader-team',p.team));
 score.append(el('div','leader-value',bat?n(p.r)+' RUNS':n(p.w)+' WICKETS'),el('div','leader-sub',bat?n(p.b)+' BALLS':Math.floor(n(p.b)/6)+'.'+n(p.b)%6+' OVERS'));
 main.append(identity,score);body.append(main);
 const stats=el('div','leader-stats'),values=bat?[['SIX',n(p.sixes)],['FOUR',n(p.fours)],['STRIKE RATE',n(p.b)?(100*n(p.r)/n(p.b)).toFixed(2):'0.00']]:[['RUNS',n(p.r)],['MAIDEN',n(p.maidens)],['ECONOMY',n(p.b)?(6*n(p.r)/n(p.b)).toFixed(2):'—']];
 for(const [label,value] of values)stats.append(el('div','leader-stat',label+': '+value));body.append(stats);return body;
}
const milestoneFrame=$('milestone-frame');let milestoneKey='',milestoneData=null;
function sendMilestone(){milestoneFrame.contentWindow?.postMessage({type:'CRICOVERLAY_MILESTONE',data:milestoneData?{command:'show',milestoneEvent:milestoneData}:{command:'hide'}},location.origin)}
milestoneFrame.addEventListener('load',sendMilestone);
function syncMilestone(c){const next=c?.milestoneEvent||null,key=next?String(c.token)+'|'+JSON.stringify(next):'';if(key!==milestoneKey){milestoneKey=key;milestoneData=next;sendMilestone()}return !!next}
const bowlerFrame=$('bowler-stats-frame');let bowlerSignature='',bowlerState=null;
function sendBowler(){bowlerFrame.contentWindow?.postMessage({type:'CRICOVERLAY_BOWLERSTATS',data:bowlerState?{...bowlerState,command:'show',visible:true}:{command:'hide',visible:false}},location.origin)}
bowlerFrame.addEventListener('load',sendBowler);
function syncBowler(c){const next=c?.title==='BOWLER STATS'?c.bowlerStats:null;const sig=JSON.stringify([next,c?.token]);if(sig!==bowlerSignature){bowlerSignature=sig;bowlerState=next;sendBowler()}return !!next}
const wicketAnimationFrame=$('wicket-animation-frame');
function animationEvent(c){if(['WICKET','WICKET ANIMATION'].includes(c?.title))return 'wicket';if(c?.title==='FREE HIT')return 'freehit';if(c?.title==='OUT')return 'out';if(c?.title==='NOT OUT')return 'notout';if(c?.title==='HAT-TRICK BALL')return 'hattrick';if(c?.title==='FOUR ANIMATION')return 'four';if(c?.title==='SIX ANIMATION')return 'six';if(c?.title==='BOUNDARY'){const v=String(c.rows?.[0]?.[0]||'').toUpperCase();return v==='FOUR'?'four':v==='SIX'?'six':null}return null;}

let wicketAnimationKey='',wicketAnimationMessage=null;
function sendWicketAnimation(){wicketAnimationFrame.contentWindow?.postMessage(wicketAnimationMessage||{type:'CRICOVERLAY_ANIMATION_STOP',match:'live'},location.origin)}
wicketAnimationFrame.addEventListener('load',sendWicketAnimation);
function syncWicketAnimation(c){
 const event=animationEvent(c),active=!!event,key=active?c.title+'|'+String(c.token??''):'';
 if(key!==wicketAnimationKey){wicketAnimationKey=key;wicketAnimationMessage=active?{type:'CRICOVERLAY_ANIMATION',match:'live',event,id:key}:null;sendWicketAnimation()}
 return active;
}
const batterFrames=[['striker','STRIKE BATTER','CRICOVERLAY_STRIKER'],['non-striker','NON STRIKE BATTER','CRICOVERLAY_NON_STRIKER']];const batterSignatures={};let lastBatterCard=null;function syncBatterSide(c){lastBatterCard=c;for(const [id,title,type] of batterFrames){const active=c?.title===title&&c.kind==='batter-side',data=active?{activeInnings:c.activeInnings,player:c.batter,visible:true}:{visible:false},sig=JSON.stringify(data);if(batterSignatures[id]!==sig){batterSignatures[id]=sig;$(id+'-frame').contentWindow?.postMessage({type,data},location.origin)}}return c?.kind==='batter-side'}for(const [id] of batterFrames)$(id+'-frame').addEventListener('load',()=>{delete batterSignatures[id];syncBatterSide(lastBatterCard)});
function renderCard(c){if(root.hidden||c?.kind==='scoreboard-info')c=null;const g=$('graphic');const batterActive=syncBatterSide(c),fireworksActive=syncFireworks(c),tourBoundaryActive=syncTourBoundaries(c),milestoneActive=syncMilestone(c),bowlerActive=syncBowler(c),wicketAnimationActive=syncWicketAnimation(c),matchupActive=syncMatchup(c),photoXIActive=syncPhotoXI(c),bothXIActive=syncBothXI(c),matchSummaryActive=syncMatchSummary(c),battingSummaryActive=syncBattingSummary(c),bowlingSummaryActive=syncBowlingSummary(c),lastWicketActive=syncLastWicket(c),targetActive=syncTarget(c),needRunActive=syncNeedRun(c),partnershipActive=syncPartnership(c),wormActive=syncWorm(c),manhattanActive=syncManhattan(c);if(batterActive||fireworksActive||tourBoundaryActive||milestoneActive||bowlerActive||wicketAnimationActive||matchupActive||photoXIActive||bothXIActive||matchSummaryActive||battingSummaryActive||bowlingSummaryActive||lastWicketActive||targetActive||needRunActive||partnershipActive||wormActive||manhattanActive){g.hidden=true;lastCardKey='';lastCardData='';clearTimeout(eventTimer);return}if(!c){g.hidden=true;lastCardKey='';lastCardData='';clearTimeout(eventTimer);return}const kind=c.kind||(/ANIMATION|FREE HIT|^OUT$|^NOT OUT$/.test(c.title)?'event':'stat'),key=c.title+'|'+(c.token??''),data=JSON.stringify(c);if(key===expiredEvent&&kind==='event'){g.hidden=true;return}if(key===lastCardKey&&data===lastCardData){g.hidden=false;return}const changed=key!==lastCardKey;lastCardKey=key;lastCardData=data;g.hidden=false;g.className=kind;g.dataset.title=c.title;g.classList.toggle('replacement',replacements.has(c.title));g.replaceChildren();if(kind!=='field-position')g.append(el('h2','',c.title==='POINT TABLE'?'POINTS TABLE':c.title));if(kind==='wagon-3d'||kind==='field-position'){g.append(renderFieldGraphic(c))}else if(kind==='points-table'){const p=c.points||{},table=el('div','points-grid');g.replaceChildren(el('h2','points-tournament',p.tournamentName||'TOURNAMENT'),el('div','points-meta','VENUE: '+(p.venue||'—')+' | STAGE: '+(p.stage||'—')),el('div','points-title','POINTS TABLE'));for(const h of ['TEAM','P','W','L','T','PTS','NRR'])table.append(el('b','points-cell',h));for(const r of p.rows||[])for(const v of [r.name,r.p,r.w,r.l,r.t,r.pts,r.nrr==null?'—':r.nrr.toFixed(3)])table.append(el('span','points-cell',v));g.append(table)}else if(kind==='weather-card'){const w=c.weather||{};g.append(el('div','utility-subtitle',w.venue),el('div','weather-temp',w.temp==null?'—':w.temp+'°C'),el('div','utility-subtitle',w.status));if(w.temp!=null)g.append(el('div','weather-details','HUMIDITY: '+w.humidity+'%  |  WIND: '+w.wind+' KM/H'))}else if(kind==='leader'){g.append(renderLeader(c))}else if(kind==='event'){const [v,label]=c.rows?.[0]||[c.title,''];g.append(el('div','event-value'+(String(v).length>3?' long':''),v));if(label)g.append(el('div','event-label',label));if(changed){clearTimeout(eventTimer);if(c.title!=='PENDING')eventTimer=setTimeout(()=>{expiredEvent=key;if(lastCardKey===key)g.hidden=true},4500)}}else if(kind==='profile'&&c.profile){const p=c.profile,body=el('div','profile-body'),info=el('div','profile-info');let portrait=el('div','portrait',String(p.name||'?').slice(0,1).toUpperCase());if(typeof p.photo==='string'&&p.photo.length<=16000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo)){portrait=el('img','portrait');portrait.src=p.photo;portrait.alt='Player photo'}info.append(el('h3','',p.name),el('p','',[p.team,p.role].filter(Boolean).join(' · ')),lines(c.rows));body.append(portrait,info);g.append(body)}else if(kind==='squad'&&Array.isArray(c.squads)){const body=el('div','squad-body');for(const team of c.squads){const t=el('section','squad-team'),ol=el('ol');for(const [i,name] of (team.players||[]).entries()){const li=el('li','',name),photo=team.photos?.[i];if(typeof photo==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)){const img=el('img','squad-portrait');img.src=photo;img.alt='';li.prepend(img)}ol.append(li)}t.append(el('h3','',team.team),ol);body.append(t)}g.append(body)}else{if(kind==='chart'&&c.chart?.values?.length)g.append(renderChart(c.chart));g.append(lines(c.rows))}if(changed){void g.offsetWidth;g.classList.add('enter')}}
setInterval(()=>{if(latest&&!root.hidden&&root.dataset.theme==='cpl'){
 syncFrame(latest);if(!$('frame').hidden)cplRibbon(latest);renderCard(separateCard(latest));
}else if(latest&&!root.hidden){if(root.dataset.theme==='reference'&&ready)draw(latest);else{syncFrame(latest);renderCard(currentCard(latest))}}},40);
bg.decode().then(()=>{ready=true;draw(latest)}).catch(()=>{});async function poll(){try{const r=await fetch(url,{cache:'no-store'});if(r.ok){if(!(r.headers.get('content-type')||'').includes('application/json'))throw Error('API unavailable');const d=await r.json();if(!d||!Number.isInteger(d.revision))throw Error('Invalid score response');root.dataset.theme=d.renderer||'reference';lastGood=Date.now();if(d.revision!==revision){revision=d.revision;latest=d.renderer==='theme2'?themeTwoScore(d.score):d.score;if(latest)draw(latest);else{root.hidden=true;renderCard(null)}}}else if(r.status===404||r.status===403){root.hidden=true;revision=-1;latest=null;renderCard(null)}else if(Date.now()-lastGood>5000){root.hidden=true;revision=-1}}catch{if(Date.now()-lastGood>5000){root.hidden=true;revision=-1}}finally{setTimeout(poll,latest?750:1500)}}poll();})();
