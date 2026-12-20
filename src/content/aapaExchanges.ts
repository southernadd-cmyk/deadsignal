import type {GameState} from '../engine/types';
import {CONVERSATIONS} from './narrativeCrew';
import {safeStopProblem} from '../engine/stories';

type Beat = readonly [string,string];
const exchanges: Record<string, readonly Beat[]> = {
 'ferryman.contact': [
  ['mara','I keep coming back to the seventh person. Which berth do we tell them is empty?'],
  ['nia','None. Ask for seven voices on the channel. I’ll count with you.'],
 ],
 'labyrinth.entry': [
  ['ivo','When a door sticks, everyone watches the motor. I watch the people waiting for it to open.'],
  ['mara','How long would you give it?'],
  ['ivo','Depends which side of the door I’m on.'],
 ],
 'other.entry': [
  ['sana','I put little crosses on my charts where someone has given me directions.'],
  ['mara','What happens when two people disagree?'],
  ['sana','Two crosses. You’d be surprised how often I need both.'],
 ],
 'shores.contact': [
  ['nia','Give me a clear order if this goes wrong. I won’t guess who you want protected.'],
  ['mara','Can you keep the way out in sight?'],
  ['nia','Already looking.'],
 ],
 'vault.arrival': [
  ['ivo','Paper would be nice. Two copies, in different pockets.'],
  ['nia','Whose pockets?'],
  ['ivo','That’s the part I was hoping you’d worked out.'],
 ],
 'finale.approach': [
  ['mara','I can plot the way back. I keep leaving room on the chart for a second ship.'],
  ['nia','Leave it there.'],
 ],
};

/** One appearance per scene in the transmission sequence. Paging and revisiting
 * are deliberate rereads. Never record a decision or consume an opportunity. */
export function crewExchange(s:GameState):string[]{
 const d=s.director;
 if(!d||s.sectorId!=='aapa_corridor'||d.pendingTravel||safeStopProblem(s))return [];
 const scene=d.cursor.node;
 let beats=exchanges[scene];
 if(scene==='call.depart'){
  const burn=CONVERSATIONS.find(c=>c.id==='n01_n04_conv_mara_ivo_01');
  if(!burn||s.ship.systems.engines.integrity<3)return [];
  beats=burn.lines.map(l=>[l.crew??'',l.text] as const);
 }
 if(!beats?.length)return [];
 const speakers=new Map(s.crew.filter(c=>c.status==='ok'&&c.hp>0).map(c=>[c.id,c.name]));
 if(beats.some(([id])=>!speakers.has(id)))return [];
 return beats.map(([id,line])=>speakers.get(id)+': '+line);
}
