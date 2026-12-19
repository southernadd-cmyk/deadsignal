import type {Crew,GameState} from '../engine/types';
import {SYSTEM_NAMES} from '../engine/types';
import {AAPA_ROUTE,STORY_TRAVEL_LEGS} from './aapaRoute';

export interface CrewBriefEntry {speakerId:string|null;text:string}
function applicable(s:GameState):boolean{
 return !!s.director&&s.sectorId===AAPA_ROUTE.id&&!!AAPA_ROUTE.nodes[s.nodeId]&&(s.phase==='bridge'||s.phase==='encounter');
}
/** New on-demand AAPA dialogue, not a legacy personal-talk event or a simulation
 * of past conversations. Only the current conscious member may speak. */
export function aapaCrewReaction(s:GameState,id:string):string|undefined{
 if(!applicable(s))return undefined;
 const c=s.crew.find(x=>x.id===id);
 if(!c||c.status!=='ok'||c.hp===0)return undefined;
 const d=s.director!,has=(fact:string)=>d.facts.includes(fact);
 if(c.fatigue>=4)return 'I’m exhausted, Captain. Keep my station limits in mind until I can rest.';
 if(c.hp<c.hpMax/2)return 'I can talk, but I’m still injured. I could use treatment.';
 switch(id){
  case 'mara':
   if(d.passengers?.status==='aboard')return 'Seven passengers in our emergency berth. Count the people, not the entries.';
   if(d.passengers?.status==='transferred')return 'The log confirms all seven passengers were transferred. That is a count I can trust.';
   if(d.passengers?.status==='unconfirmed')return 'Our passenger transfer is unconfirmed. I won’t enter a safe arrival in the log.';
   if(has('ferryman.report_sent')||has('ferryman.tug_requested'))return 'The emergency call is on record. That is not confirmation that the courier made it home.';
   return 'Before we change course, check the actual position. A route on a chart is not an arrival.';
  case 'ivo':
   if(s.ship.fires.length||s.ship.breaches.length)return 'We have active ship hazards. Let’s handle those before relying on our equipment.';
   if(Object.values(s.ship.systems).some(sys=>sys.integrity<3))return 'Some of our systems are damaged. I’d trust an integrity reading over a promise that everything works.';
   if(has('evidence.station_audit'))return 'The signed station audit is in the record. Keep those dates separate from any theory about the fault.';
   if(has('labyrinth.release_repaired'))return 'The log records an offline hatch repair, not a gateway restart. Keep that distinction.';
   return 'A machine can report the wrong thing perfectly. Compare its readings with an independent record.';
  case 'nia':
   if(d.battleReport?.detail==='victory')return 'The patrol was destroyed. The battle report does not establish the courier’s safety.';
   if(d.battleReport?.detail==='retreat')return 'We withdrew from the patrol. The custody dispute remains unresolved.';
   if(has('shores.neutral'))return 'Neutral passage is on record. Keeping our ship safe is not the same as settling their dispute.';
   return 'I’ll keep watch. We can protect this ship without assuming every other vessel is hostile.';
  case 'sana':{
   const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===d.pendingTravel?.choice);
   if(leg&&s.nodeId===leg.from)return 'The course to '+AAPA_ROUTE.nodes[leg.to].name+' is authorised. We have not made that jump.';
   if(leg&&s.nodeId===leg.to)return 'We have arrived at '+AAPA_ROUTE.nodes[leg.to].name+'. The mission still awaits a safe stop.';
   return 'I’m charting from our recorded position at '+AAPA_ROUTE.nodes[s.nodeId].name+'. No guesswork about the next arrival.';
  }
  case 'rafi':return 'I’ll check the emergency bus against the actual system readings. I’m not signing off on a fault I haven’t tested.';
  case 'elias':return 'A medical record is not permission to treat. Ask the person, not the terminal.';
  case 'tomas':return 'I trust a component’s serial plate more than a seller’s story. Check what is actually in the hold.';
  case 'vesper':return 'An offer and an agreement are different things. Keep the signed terms and the refusals.';
  case 'amara':return 'We can command this ship. That does not give us command of the people we meet.';
  case 'dax':return 'A quiet crossing matters more than a spectacular victory. Check who made it back.';
  case 'lyra':return 'Keep the observation and the explanation separate. We can publish evidence without claiming a universal cause.';
  case 'kit':return 'Keep the emergency channel open. A missing entry is not a reason to stop listening.';
  default:return undefined;
 }
}
function condition(c:Crew):string{
 if(c.status==='dead')return c.name+' is deceased. No live reply is available.';
 if(c.status==='down')return c.name+' is incapacitated. No live reply is available.';
 return c.name+', '+c.role+'. HP '+c.hp+' of '+c.hpMax+'. Fatigue '+c.fatigue+' of 5. Morale '+c.morale+'. '+(c.station?'Assigned to '+SYSTEM_NAMES[c.station]+'.':'On standby.');
}
/** Readout and dialogue are separate entries. Absence/death never substitutes
 * a narrator or another crew member for the unavailable speaker. */
export function aapaCrewBriefing(s:GameState):CrewBriefEntry[]{
 if(!applicable(s))return [];
 const entries:CrewBriefEntry[]=[{speakerId:null,text:'Crew briefing at '+AAPA_ROUTE.nodes[s.nodeId].name+'. '+s.crew.filter(c=>c.status==='ok').length+' conscious crew, '+s.crew.filter(c=>c.status==='down').length+' incapacitated, '+s.crew.filter(c=>c.status==='dead').length+' deceased.'}];
 for(const c of s.crew){
  entries.push({speakerId:null,text:'Readout: '+condition(c)});
  const spoken=aapaCrewReaction(s,c.id);
  if(spoken)entries.push({speakerId:c.id,text:c.name+': '+spoken});
 }
 return entries;
}
