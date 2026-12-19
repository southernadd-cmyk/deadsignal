import type {GameState} from '../engine/types';
import {engineeringEventText,type NarrativeEvent} from '../engine/storyHistory';
import {AAPA_ROUTE} from './aapaRoute';
import {ITEMS} from './equipment';
import {CREW_DEFS} from './crew';
import {aapaReceipt} from './aapaTrading';

export interface ShipHistorySummary{
 hullDamage:number;hullGains:number;systemDamage:number;systemRecovery:number;
 manualRepairs:number;repairParts:number;hazardsCleared:number;
 equipmentChanges:{sequence:number;id:string;name:string;change:'installed'|'removed'}[];
 tradeReceipts:number;paidHullRepairs:number;
 recruits:string[];losses:string[];
}
function applicable(s:GameState):boolean{
 return !!s.director&&s.sectorId===AAPA_ROUTE.id&&Object.hasOwn(AAPA_ROUTE.nodes,s.nodeId);
}
const name=(id:string)=>Object.hasOwn(CREW_DEFS,id)?CREW_DEFS[id].name:undefined;

/** A detached summary of verified recorded net changes, not a reconstruction
 * from current health, equipment, inventory, cumulative combat stats or crew. */
export function aapaShipHistorySummary(s:GameState):ShipHistorySummary{
 const result:ShipHistorySummary={hullDamage:0,hullGains:0,systemDamage:0,systemRecovery:0,manualRepairs:0,repairParts:0,hazardsCleared:0,equipmentChanges:[],tradeReceipts:0,paidHullRepairs:0,recruits:[],losses:[]};
 if(!applicable(s))return result;
 const seen=new Set<number>(),unique=(e:NarrativeEvent)=>Number.isSafeInteger(e.sequence)&&e.sequence>0&&!seen.has(e.sequence)&&Object.hasOwn(AAPA_ROUTE.nodes,e.node);
 for(const e of s.storyHistory.events){
  if(!unique(e))continue;
  seen.add(e.sequence);
  if(e.kind==='engineering'&&engineeringEventText(e.subject,e.detail)){
   const delta=/^(hull|integrity):(\d+):(\d+)(?::([01]))?$/.exec(e.detail);
   if(delta){
    const [,kind,a,b,parts]=delta,difference=Number(b)-Number(a);
    if(kind==='hull'){
     if(difference<0)result.hullDamage-=difference;else result.hullGains+=difference;
    }else{
     if(difference<0)result.systemDamage-=difference;else result.systemRecovery+=difference;
     if(parts!==undefined){result.manualRepairs++;result.repairParts+=Number(parts);}
    }
   }else if(e.detail.endsWith(':cleared'))result.hazardsCleared++;
  }
  if(e.kind==='installation'&&Object.hasOwn(ITEMS,e.subject)){
   const item=ITEMS[e.subject];
   const installed=e.detail==='installed'&&['weapon','module','upgrade'].includes(item.category);
   const removed=(e.detail==='removed:utility'&&item.category==='module')||(e.detail==='removed:upgrade'&&item.category==='upgrade');
   if(installed||removed)result.equipmentChanges.push({sequence:e.sequence,id:e.subject,name:item.name,change:installed?'installed':'removed'});
  }
  if(e.kind==='trade'&&aapaReceipt(e)){
   result.tradeReceipts++;
   if(e.subject==='hull'&&e.detail.startsWith('buy:'))result.paidHullRepairs++;
  }
  if(e.kind==='recruit'&&e.detail==='joined'&&name(e.subject)&&!result.recruits.includes(e.subject))result.recruits.push(e.subject);
  if(e.kind==='death'&&e.detail==='dead'&&name(e.subject)&&!result.losses.includes(e.subject))result.losses.push(e.subject);
 }
 return result;
}

/** Later mission context. Each page describes an actual recorded outcome
 * and explicitly separates history from present-day capability and permission. */
export function aapaShipHistoryLines(s:GameState):string[]{
 const d=s.director;
 if(!applicable(s)||!d||s.phase!=='bridge'||s.result||s.combat||d.pendingTravel||s.nodeId!=='aapa:controller')return [];
 if(!['finale.approach','finale.decision','return.personal'].includes(d.cursor.node))return [];
 const h=aapaShipHistorySummary(s),lines:string[]=[];
 if(d.cursor.node==='finale.approach'){
  if(h.hullDamage||h.systemDamage)lines.push('Captain’s log: Earlier recorded losses total '+h.hullDamage+' hull points and '+h.systemDamage+' system integrity points. Check present condition before the console test.');
  if(h.hullGains||h.systemRecovery)lines.push('Engineering log: Recorded gains of '+h.hullGains+' hull points and '+h.systemRecovery+' system integrity points. These include net changes, not necessarily repairs.');
  if(h.manualRepairs||h.paidHullRepairs||h.hazardsCleared){
   lines.push('Engineering log: System repair orders: '+h.manualRepairs+'; spare parts used: '+h.repairParts+'; paid hull repair receipts: '+h.paidHullRepairs+'; hazard clearances: '+h.hazardsCleared+'. Past changes, not proof of readiness.');
  }
  if(h.equipmentChanges.length){
   const last=h.equipmentChanges.at(-1)!;
   lines.push('Engineering log: '+last.name+' was '+last.change+' in the last recorded fitting change. Check the actual fittings before relying on it.');
  }
 }
 if(d.cursor.node==='finale.decision'){
  for(const id of h.losses)lines.push('Captain’s log: '+name(id)+' was lost earlier in the voyage. No choice at this console can reverse that loss.');
 }
 if(d.cursor.node==='return.personal'){
  if(h.tradeReceipts)lines.push('Captain’s log: '+h.tradeReceipts+' recognised trade receipts remain in the journal. They record past transactions, not the ship’s current balance.');
  for(const id of h.recruits)lines.push('Captain’s log: '+name(id)+' joined the Wayfarer during this voyage. The recorded recruitment remains part of its history.');
 }
 return lines;
}
