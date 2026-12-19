import type {GameState} from '../engine/types';
import type {NarrativeEvent} from '../engine/storyHistory';
import {ITEMS} from './equipment';
import {AAPA_ROUTE} from './aapaRoute';

function applicable(s:GameState):boolean{
 return !!s.director&&s.sectorId===AAPA_ROUTE.id&&!!AAPA_ROUTE.nodes[s.nodeId]&&(s.phase==='bridge'||s.phase==='encounter');
}
/** Place-specific service context, not an assertion that a named broker is present. */
export function aapaDockContext(s:GameState):string|undefined{
 if(!applicable(s)||s.phase!=='encounter')return undefined;
 if(s.nodeId==='aapa:supply')return 'Independent supply dock. Local supply and repair services are separate from Ren’s authored offers.';
 if(s.nodeId==='aapa:registry')return 'Registry berth. Local dock services are separate from registry records and medical decisions.';
 return undefined;
}
const goods:Record<string,string>={fuel:'fuel',supplies:'supplies',parts:'spare parts',hull:'hull points',recruit:'crew hire'};
const resources=['fuel','supplies','scrap','parts'] as const;
/** Interpret existing committed receipts; unknown or older formats must not be
 * reconstructed from current inventory or current shop prices. */
export function aapaReceipt(e:NarrativeEvent):string|undefined{
 if(e.kind!=='trade')return undefined;
 if(e.detail==='narrative purchase'){
  switch(e.subject){
   case 'wideband_scanner':return 'Ren delivered the Wideband Scanner. Agreed price: five scrap; no remote access granted by this purchase.';
   case 'gift.offer.2':return 'Ren issued an ordinary receipt for two spare parts, agreed price four scrap. No technical-data obligation.';
   case 'mine.trade.1':return 'Rima’s settlement delivered two supplies, agreed price three scrap.';
  }
 }
 if(e.subject==='gift.offer.1'&&e.detail==='scrap:-2,parts:2')return 'Ren delivered two spare parts for two scrap, with a separate first-refusal agreement on non-personal technical traces.';
 if(e.subject==='vault.gift.2'&&e.detail==='scrap:-2,release')return 'Ren received two scrap and issued a written release from the technical-data agreement.';
 const m=/^(buy:(\d+)|sell|BUY_ITEM|SELL_ITEM):fuel:(-?\d+),supplies:(-?\d+),scrap:(-?\d+),parts:(-?\d+)$/.exec(e.detail);
 if(!m)return undefined;
 const delta=m.slice(3).map(Number);
 if(!delta.every(Number.isSafeInteger))return undefined;
 let label:string;
 if(m[1].startsWith('buy:')){
  if(!Object.hasOwn(goods,e.subject)||!Number.isSafeInteger(Number(m[2]))||Number(m[2])<1)return undefined;
  label=e.subject==='hull'?'Paid repair: '+m[2]+' hull points.':e.subject==='recruit'?'Paid recruitment.':'Bought '+m[2]+' '+(e.subject==='parts'&&m[2]==='1'?'spare part':goods[e.subject])+'.';
 }else if(m[1]==='sell'){
  if(e.subject!=='parts')return undefined;
  label='Sold one spare part.';
 }else{
  if(!Object.hasOwn(ITEMS,e.subject))return undefined;
  label=(m[1]==='BUY_ITEM'?'Bought ':'Sold ')+ITEMS[e.subject].name+'.';
 }
 const changes=resources.flatMap((r,i)=>delta[i]?[ (delta[i]>0?'Gained ':'Spent ')+Math.abs(delta[i])+' '+(r==='parts'?'spare parts':r) ]:[]);
 return label+(changes.length?' '+changes.join('; ')+'.':' No recorded store change.');
}
/** Read-only ledger. Historical terms are not the current balance or a claim of
 * ongoing obligations. Existing authored receipts have fixed terms. */
export function aapaTradeLog(s:GameState):string[]{
 if(!applicable(s))return [];
 const context=aapaDockContext(s);
 const lines=[context??'Trade log: current position '+AAPA_ROUTE.nodes[s.nodeId].name+'.',
  'Current balance: '+s.inventory.scrap+' scrap'+(s.debt?', owing '+s.debt+' scrap for tow debt':'')+'.',
  'Current stores: '+s.inventory.fuel+' fuel, '+s.inventory.supplies+' supplies, '+s.inventory.parts+' spare parts.',
  'Recorded receipts in expedition order. Earlier transactions may be unavailable.'];
 const events=s.storyHistory.events.filter(e=>e.kind==='trade'&&!!AAPA_ROUTE.nodes[e.node]);
 if(!events.length)lines.push('No trade receipts recorded yet.');
 for(const e of events)lines.push('Turn '+e.turn+', '+AAPA_ROUTE.nodes[e.node].name+': '+(aapaReceipt(e)??'Trade recorded; receipt details unavailable.'));
 return lines;
}
