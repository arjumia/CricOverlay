function deliveryCards(before, after) {
 const cards = [];
 const add = (title, value, label) => cards.push({kind:'event', title, rows:[[String(value),label]]});
 const batter = before.striker, bowler = before.bowler;
 const runs = after.batStats?.[batter]?.r || 0;
 const crossed = (a,b,step) => Math.floor(b/step)>Math.floor((a||0)/step);
 if(after.wickets>before.wickets) add('WICKET','WICKET',after.dismissed?.at(-1)||'');
 else if(after.sixes>(before.sixes||0)) add('BOUNDARY','SIX',batter);
 else if(after.fours>(before.fours||0)) add('BOUNDARY','FOUR',batter);
 if(!cards.length && (after.deliveryHistory?.length||0)>(before.deliveryHistory?.length||0)){
  const ball=after.deliveryHistory.at(-1),labels={'0':'DOT BALL','1':'ONE','2':'TWO','3':'THREE'};
  const value=labels[ball.label]||(/^Wd/.test(ball.label)?'WIDE':/^Nb/.test(ball.label)?'NO BALL':ball.label);
  if(value)add('DELIVERY',value,batter);
 }
 if(after.wickets>before.wickets){
  const name=after.dismissed?.at(-1),stat=after.batStats?.[name];
  if(name&&stat)cards.push({kind:'summary',title:'LAST DISMISSAL',rows:[[name,(stat.r||0)+' runs · '+(stat.b||0)+' balls']]});
 }
 if(crossed(before.batStats?.[batter]?.r,runs,50)) add('BATTING MILESTONE',Math.floor(runs/50)*50,batter);
 const wickets=after.bowlStats?.[bowler]?.w||0;
 if(wickets===5 && (before.bowlStats?.[bowler]?.w||0)<5) add('FIVE-WICKET HAUL','5 WICKETS',bowler);
 if(crossed(before.runs,after.runs,50)) add('TEAM MILESTONE',Math.floor(after.runs/50)*50,after.batting);
 if(after.ended && !before.ended) add(after.targetReached?'TARGET REACHED':'INNINGS COMPLETE',after.runs+'–'+after.wickets,after.batting);
 return cards;
}
