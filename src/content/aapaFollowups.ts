import type {GameState} from '../engine/types';
import {narrativeSafeStop,opportunityRule,type Opportunity,type OpportunityKind} from '../engine/storyDispatch';
import type {NarrativeEvent} from '../engine/storyHistory';
import {AAPA_ROUTE} from './aapaRoute';
import {CREW_DEFS} from './crew';
import {aapaReceipt} from './aapaTrading';

const titles:Record<OpportunityKind,string>={memorial:'Memorial',battle_debrief:'Battle debrief',trade_followup:'Trade follow-up',recruit_followup:'Recruitment follow-up'};
export interface FollowupEntry{
 sourceSequence:number;kind:OpportunityKind;status:Opportunity['status'];dueJump:number;
 text:string;canAcknowledge:boolean;
}
function applicable(s:GameState):boolean{
 return !!s.director&&!s.tutorial&&s.sectorId===AAPA_ROUTE.id&&Object.hasOwn(AAPA_ROUTE.nodes,s.nodeId);
}
function sourceText(s:GameState,o:Opportunity,e:NarrativeEvent):string|undefined{
 if(!Object.hasOwn(AAPA_ROUTE.nodes,e.node)||opportunityRule(e)?.kind!==o.kind)return undefined;
 const name=Object.hasOwn(CREW_DEFS,e.subject)?CREW_DEFS[e.subject].name:undefined;
 switch(o.kind){
  case 'memorial':
   return name&&e.detail==='dead'?name+' was lost during the voyage. Take a moment to remember them. This entry does not establish a personal recording.':undefined;
  case 'recruit_followup':
   return name&&e.detail==='joined'?name+' joined the crew. Note the recruitment independently of present availability.':undefined;
  case 'trade_followup':
   return aapaReceipt(e);
  case 'battle_debrief':{
   const report=s.director?.battleReport;
   if(!report||report.sequence!==e.sequence||report.key!==e.subject||report.detail!==e.detail)return undefined;
   return e.detail==='victory'?'The patrol engagement ended in victory. Courier safety remains unverified.':e.detail==='retreat'?'Wayfarer withdrew. Custody dispute remains unresolved.':undefined;
  }
 }
}
/** Retain pending, ready and acknowledged entries. No state change on reading;
 * unavailable legacy sources cannot be acknowledged as authored consequences. */
export function aapaFollowupEntries(s:GameState):FollowupEntry[]{
 if(!applicable(s))return [];
 const safe=narrativeSafeStop(s)&&!s.director!.pendingTravel;
 const events=new Map<number,NarrativeEvent|null>(),counts=new Map<number,number>();
 for(const e of s.storyHistory.events)events.set(e.sequence,events.has(e.sequence)?null:e);
 for(const o of s.storyDispatch.opportunities)counts.set(o.sourceSequence,(counts.get(o.sourceSequence)??0)+1);
 return s.storyDispatch.opportunities.map(o=>{
  const event=events.get(o.sourceSequence);
  const source=counts.get(o.sourceSequence)===1&&event&&Number.isSafeInteger(o.sourceSequence)&&o.sourceSequence>0&&o.sourceSequence<=s.storyDispatch.cursor?sourceText(s,o,event):undefined;
  const canAcknowledge=!!source&&safe&&o.status==='ready'&&s.stats.jumps>=o.dueJump;
  const status=o.status==='consumed'?'Acknowledged.':o.status==='pending'?'Pending; due after jump '+o.dueJump+' and a safe stop.':canAcknowledge?'Ready to acknowledge.':'Ready, but acknowledgement unavailable at this stop or source.';
  return {sourceSequence:o.sourceSequence,kind:o.kind,status:o.status,dueJump:o.dueJump,
   text:titles[o.kind]+': '+(source??'Source details unavailable.')+' '+status,canAcknowledge};
 });
}
export function aapaFollowupPages(s:GameState):string[]{
 if(!applicable(s))return [];
 const entries=aapaFollowupEntries(s);
 const lines=['Expedition follow-ups. Optional acknowledgements record that you reviewed an event. No time, resources or rewards are exchanged.'];
 if(!entries.length)lines.push('No deferred follow-ups recorded yet.');
 else for(const entry of entries)lines.push(entry.text);
 return lines;
}
