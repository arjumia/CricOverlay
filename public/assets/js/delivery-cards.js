// Current innings only; use the committed dismissal list, never a pending draft.
function lastWicketData(sc){
 const name=sc?.dismissed?.at(-1);if(!name)return null;
 const stat=sc.batStats?.[name]||{},n=v=>Math.max(0,Number(v)||0);
 let fours=0,sixes=0;const states=[...(sc.history||[]),sc];
 for(let i=1;i<states.length;i++){const delta=n(states[i].batStats?.[name]?.r)-n(states[i-1].batStats?.[name]?.r);if(delta===4)fours++;if(delta===6)sixes++;}
 return {activeInnings:Number(sc.inningsNumber)||1,lastWicket:{name,runs:n(stat.r),balls:n(stat.b),fours:n(stat.fours??fours),sixes:n(stat.sixes??sixes),strikeRate:n(stat.b)?100*n(stat.r)/n(stat.b):0,teamWickets:n(sc.wickets)}};
}
function deliveryCards(before, after) {
 const cards = [];
 const add = (title, value, label) => cards.push({kind:'event', title, rows:[[String(value),label]]});
 const batter = before.striker, bowler = before.bowler;
 const runs = after.batStats?.[batter]?.r || 0;
 const crossed = (a,b,step) => Math.floor(b/step)>Math.floor((a||0)/step);
 if(after.wickets>before.wickets) add('WICKET','WICKET',after.dismissed?.at(-1)||'');
 else if(after.sixes>(before.sixes||0)) add('BOUNDARY','SIX',batter);
 else if(after.fours>(before.fours||0)) add('BOUNDARY','FOUR',batter);
 if(!cards.length && (after.deliveryHistory?.length||0)>(before.deliveryCount??before.deliveryHistory?.length??0)){
  const ball=after.deliveryHistory.at(-1),labels={'0':'DOT BALL','1':'ONE','2':'TWO','3':'THREE'};
  const value=labels[ball.label]||(/^Wd/.test(ball.label)?'WIDE':/^Nb/.test(ball.label)?'NO BALL':ball.label);
  if(value)add('DELIVERY',value,batter);
 }
 if(!after.ended && (after.deliveryHistory?.length||0)>(before.deliveryCount??before.deliveryHistory?.length??0) && (after.deliveryHistory.at(-1)?.noBall||/^Nb/.test(after.deliveryHistory.at(-1)?.label||''))) add('FREE HIT','FREE HIT','NEXT DELIVERY');
 if(after.wickets>before.wickets){
  const name=after.dismissed?.at(-1),stat=after.batStats?.[name];
  if(name&&stat)cards.push({kind:'last-wicket',title:'LAST DISMISSAL',lastWicket:lastWicketData(after),rows:[[name,(stat.r||0)+' runs · '+(stat.b||0)+' balls']]});
 }
 if(crossed(before.batStats?.[batter]?.r,runs,50)){const stat=after.batStats?.[batter]||{},states=[...(after.history||[]),after];let fours=0,sixes=0;for(let i=1;i<states.length;i++){const d=(states[i].batStats?.[batter]?.r||0)-(states[i-1].batStats?.[batter]?.r||0);if(d===4)fours++;if(d===6)sixes++;}const milestone=Math.floor(runs/50)*50;add('BATTING MILESTONE',milestone,batter);cards.at(-1).milestoneEvent={kind:'batting',name:batter,runs,milestone,balls:stat.b||0,fours:stat.fours??fours,sixes:stat.sixes??sixes};}
 const wickets=after.bowlStats?.[bowler]?.w||0;
 const bowlingMilestone=[3,5,10].filter(t=>(before.bowlStats?.[bowler]?.w||0)<t&&wickets>=t).at(-1);if(bowlingMilestone){add(bowlingMilestone===5?'FIVE-WICKET HAUL':'BOWLING MILESTONE',bowlingMilestone+' WICKETS',bowler);const v=after.bowlStats?.[bowler]||{};cards.at(-1).milestoneEvent={kind:'bowling',name:bowler,wickets,milestone:bowlingMilestone,legalBalls:v.b||0,runsConceded:v.r||0};}
 if(crossed(before.runs,after.runs,50)) add('TEAM MILESTONE',Math.floor(after.runs/50)*50,after.batting);
 if(after.ended && !before.ended) add(after.targetReached?'TARGET REACHED':'INNINGS COMPLETE',after.runs+'–'+after.wickets,after.batting);
 return cards;
}

// Keep important automatic cues in order, even if another ball is scored quickly.
function automaticCardDuration(c){return c.milestoneEvent?6000:['WICKET','BOUNDARY','FREE HIT','FOUR ANIMATION','SIX ANIMATION','WICKET ANIMATION'].includes(c.title)?4450:['BOUNDARY','DELIVERY','FREE HIT'].includes(c.title)?2200:4500;}
let automaticCueSerial=0;
function queueDeliveryCards(previous,incoming,now){
 let start=previous?.start??now, cards=[...(previous?.cards||[])];
 while(cards.length&&start+automaticCardDuration(cards[0])<=now)start+=automaticCardDuration(cards.shift());
 if(!cards.length)start=now;
 // Ordinary ball cues need not delay a milestone or dismissal already on air.
 const additions=cards.length?incoming.filter(c=>c.title!=='DELIVERY'):incoming;
 if(cards.length>=4){cards=cards.filter((c,i)=>i===0||!['DELIVERY','BOWLER STATS','FREE HIT','BOUNDARY'].includes(c.title));}
 cards.push(...additions.map(c=>({...c,token:now+'-auto-'+(++automaticCueSerial)})));
 return cards.length?{start,cards}:null;
}

function bowlerStatsCard(sc){
 const name=sc?.bowler;if(!name)return null;
 const v=sc.bowlStats?.[name]||{},n=x=>Math.max(0,Number(x)||0),ends=new Map();
 for(const x of [...(sc.history||[]),sc])if(n(x.balls)%6===0&&!ends.has(n(x.balls)))ends.set(n(x.balls),x);
 let maidens=0;for(const [b,end] of ends){const start=ends.get(b-6);if(!start)continue;const a=start.bowlStats?.[name]||{},z=end.bowlStats?.[name]||{};if(n(z.b)-n(a.b)===6&&n(z.r)-n(a.r)===0)maidens++;}
 const legalBalls=n(v.b),runs=n(v.r),wickets=n(v.w);
 return {title:'BOWLER STATS',kind:'bowler-stats',rows:[],bowlerStats:{activeInnings:Number(sc.inningsNumber)||1,bowler:{name,legalBalls,runs,wickets,maidens:n(v.maidens??v.m??maidens),economy:legalBalls?runs*6/legalBalls:0}}};
}
