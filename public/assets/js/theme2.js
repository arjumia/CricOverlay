function themeTwoScore(data){
 if(data&&data.inningsStarted!==false)return data;
 const batting=data?.batting||data?.team1||'Team A';
 const bowling=data?.bowling||(batting===data?.team2?data?.team1:data?.team2)||'Team B';
 return {...data,inningsStarted:false,batting,bowling,'live-total':'0-0','live-overs':'0.0','live-bat1':'Batter 1','live-bat2':'Batter 2','live-bat1stat':'0 0','live-bat2stat':'0 0','live-bowl':'Bowler','live-bowlstat':'0-0 0.0',rate:'0.00',target:null,deliveries:[],ticker:['WAITING FOR FIRST BALL']};
}
// The 928 × 48 layout follows the supplied lower-third artwork.
function themeTwoMessages(s){
 if(s.card?.kind==='scoreboard-info'&&s.card.message)return [s.card.message];
 if(s.inningsStarted===false)return ['WAITING FOR FIRST BALL',...(s.preMatch||[])];
 const lines=s.freeHit?['FREE HIT NEXT BALL']:[],chase=s.chase;
 if(s.inningsEnded)lines.push(s.target&&chase?.[0]===0?'TARGET REACHED':'INNINGS COMPLETE');
 if(s.target)lines.push('TARGET: '+s.target);
 if(chase&&!s.inningsEnded){
  const [runs,balls]=chase;
  lines.push('NEED '+runs+' FROM '+balls+' BALLS');
  if(balls>0)lines.push('RRR: '+(runs*6/balls).toFixed(2));
 }
 lines.push('CRR: '+(s.rate||'0.00'));
 if(s.info?.EXTRA)lines.push(s.info.EXTRA);
 if(s.info?.WINFIRE&&s.inningsEnded)lines.push(s.info.WINFIRE);
 if(s.boundaries)lines.push('FOURS: '+s.boundaries[0]+' · SIXES: '+s.boundaries[1]);
 return [...new Set([...lines,...(s.ticker||[]).filter(t=>t&&!/^(CURRENT RUN RATE|CRR:)/i.test(t))])];
}
function renderThemeTwo(svg, score, phase=0) {
 const ns='http://www.w3.org/2000/svg';
 function node(parent,tag,attrs,text){
  const n=document.createElementNS(ns,tag);
  for(const [name,value] of Object.entries(attrs))n.setAttribute(name,value);
  if(text!==undefined)n.textContent=String(text).toUpperCase();
  parent.appendChild(n);return n;
 }
 svg.replaceChildren();
 const defs=node(svg,'defs',{});const reverse=score.batting===score.team2;const custom=i=>score.customTeamColors&&/^#[0-9a-f]{6}$/i.test(score.jerseyColors?.[i]||'')?score.jerseyColors[i]:null;
 const contrast=(hex,fallback)=>{if(!hex)return fallback;const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#111':'#fff'};const batInk=contrast(custom(reverse?1:0),'#fff'),bowlInk=contrast(custom(reverse?0:1),'#fff');
 for(const [id,base,light] of [['bat',custom(reverse?1:0)||'#152e67','#234785'],['mid','#dadbd4','#f1f0e9'],['bowl',custom(reverse?0:1)||'#940f1f','#b6232b']]){
  const p=node(defs,'pattern',{id:'t2-'+id,width:28,height:28,patternUnits:'userSpaceOnUse'});
  node(p,'rect',{width:28,height:28,fill:base});
  node(p,'path',{d:'M-14 0L14 28L42 0 M0 0L28 28 M0 28L28 0',fill:'none',stroke:light,'stroke-width':1.3,opacity:.56});
 }
 for(const [x,w,id] of [[0,431,'bat'],[431,172,'mid'],[603,325,'bowl']])node(svg,'rect',{x,width:w,height:48,fill:'url(#t2-'+id+')'});
 for(const x of [81,199,846])node(svg,'path',{d:'M'+x+' 0v48',stroke:'#ffffff','stroke-opacity':.38});
 function label(value,x,y,w,size,fill='#fff',anchor='middle'){
  const n=node(svg,'text',{x:anchor==='start'?x:x+w/2,y,fill,'text-anchor':anchor,'font-family':'Arial, sans-serif','font-weight':size>=12?600:400,'font-size':size},String(value??''));
  if(n.getComputedTextLength()>w){n.setAttribute('textLength',w);n.setAttribute('lengthAdjust','spacingAndGlyphs')}return n;
 }
 function team(value,x,ink){const words=String(value||'').toUpperCase().split(/\s+/);const cut=Math.ceil(words.length/2);
  label(words.slice(0,cut).join(' '),x,words.length>1?23:28,76,14,ink);if(words.length>1)label(words.slice(cut).join(' '),x,35,76,14,ink)}
 team(score.batting||score.team1,2,batInk);team(score.bowling||score.team2,849,bowlInk);
 label(score['live-total'],84,25,112,23,custom(reverse?1:0)?batInk:'#ffd143');label('OVERS '+String(score['live-overs']||'').split('/')[0].trim(),84,40,112,11,custom(reverse?1:0)?batInk:'#e7eaf3');
 for(const [i,y] of [[1,18],[2,40]]){
  const [runs,balls]=String(score['live-bat'+i+'stat']||'0 0').trim().split(/\s+/);
  label(String(score['live-bat'+i]||'').toUpperCase(),216,y,163,14,batInk,'start');label(runs,381,y,27,15,batInk);label(balls,409,y,17,11,custom(reverse?1:0)?batInk:'#dbe4f3');
 }
 node(svg,'path',{d:'M204 9l7 5-7 5z',fill:'#ffcc35'});
 const messages=themeTwoMessages(score);
 const message=messages[phase%messages.length];
 const clip=node(defs,'clipPath',{id:'t2-message-clip'});node(clip,'rect',{x:436,y:2,width:162,height:44});
 const group=node(svg,'g',{'clip-path':'url(#t2-message-clip)'});
 const mid=label(message,436,32,162,20,'#18386e');group.appendChild(mid);
 if(mid.hasAttribute('textLength')){
  mid.removeAttribute('textLength');mid.removeAttribute('lengthAdjust');mid.setAttribute('text-anchor','start');mid.setAttribute('x',436);
  const distance=Math.max(0,mid.getComputedTextLength()-162);
  const slide=node(mid,'animate',{attributeName:'x',values:'436;436;'+(436-distance)+';'+(436-distance),keyTimes:'0;0.12;0.88;1',dur:'4.3s',fill:'freeze'});slide.beginElement?.();
 }

 if(phase){const motion=node(mid,'animate',{attributeName:'opacity',from:0,to:1,dur:'.38s',fill:'freeze'});motion.beginElement?.()}

 label(String(score['live-bowl']||'').toUpperCase(),613,18,147,15,bowlInk,'start');
 const [fig,overs]=String(score['live-bowlstat']||'0-0 0.0').trim().split(/\s+/);
 if(score.ballSpeed)label(score.ballSpeed+' KM/H SIM',764,18,78,14,bowlInk);else{label(fig,764,18,46,16,bowlInk);label('('+overs+')',810,18,32,11,bowlInk);}
 (score.deliveries||[]).filter(Boolean).slice(-8).forEach((ball,i)=>{
  const cx=623+23*i;node(svg,'circle',{cx,cy:35,r:10.5,fill:ball==='W'?'#bc1632':ball==='4'?'#1764d8':ball==='6'?'#000000':'#fff',stroke:'#ffffff66','stroke-width':.7});label(ball,cx-9,39,18,12,['W','4','6'].includes(ball)?'#fff':'#222');
 });
}
