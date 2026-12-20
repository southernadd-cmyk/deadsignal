import type {GameState} from '../engine/types';

function voice(s:GameState,preferred:string,text:string,exclude:readonly string[]=[]):string{
 const awake=s.crew.filter(c=>c.status==='ok'&&c.hp>0&&!exclude.includes(c.id));
 const speaker=awake.find(c=>c.id===preferred)??awake[0];
 return speaker?speaker.name+': '+text:'';
}

/** One call on a new injury or a change in hull condition. */
export function roundVoice(s:GameState,hullBefore:number,standing:readonly string[]):string{
 const fallen=s.crew.find(c=>standing.includes(c.id)&&c.status!=='ok');
 if(fallen)return voice(s,'nia',fallen.status==='dead'
  ?fallen.name+' is gone. I’ll take the next call.'
  :fallen.name+' is down. Keep the passage to the medbay clear.');
 if(s.ship.hull>=hullBefore)return '';
 const threshold=s.ship.hullMax/4;
 if(hullBefore>threshold&&s.ship.hull<=threshold)
  return voice(s,'mara','I can feel the frame twisting through the controls. Give me room to turn.');
 if(hullBefore===s.ship.hullMax)
  return voice(s,'ivo','That one came through. Check the seals behind your seats.');
 return '';
}

/** Called only after the mission renderer verifies the recorded battle. */
export function patrolVoices(s:GameState):string[]{
 const r=s.director?.battleReport;
 if(!r||s.phase!=='bridge'||(r.detail!=='victory'&&r.detail!=='retreat'))return [];
 const lost=r.lostCrewIds;
 const lines:string[]=[];
 if(lost.length){
  const names=lost.map(id=>s.crew.find(c=>c.id===id)?.name??id).join(', ');
  lines.push(voice(s,'nia','Leave the watch list up a moment. I want to see '+names+' on it before we change it.',lost)
   ||'Narrator: The watch list still carries the names of the dead.');
 }
 if(r.hull*4<=r.hullMax){
  lines.push(voice(s,'ivo','I had my hand on the bulkhead when the firing stopped. I could feel the pumps start up again.',lost));
 }else if(r.hullDamage){
  lines.push(voice(s,'ivo','I’ve marked the hits in chalk. If a line splits, call me straight away.',lost));
 }else if(!lost.length){
  lines.push(r.detail==='retreat'
   ?voice(s,'mara','I kept waiting for another shot. I was halfway through the turn before I realised I could breathe.',lost)
   :voice(s,'nia','I’m still listening on the patrol frequency. Give me another minute.',lost));
 }
 return lines.filter(Boolean);
}
