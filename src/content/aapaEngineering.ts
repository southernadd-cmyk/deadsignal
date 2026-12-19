import {POWERED,SYSTEM_IDS,SYSTEM_NAMES,type GameState,type PoweredSystem} from '../engine/types';
import {allHazards,powerUsed,reactorCapacity} from '../engine/core';
import {engineeringEventText} from '../engine/storyHistory';
import {ITEMS} from './equipment';
import {AAPA_SECTOR_ID} from './aapaRoute';

function applicable(s:GameState):boolean{
 return !!s.director&&s.sectorId===AAPA_SECTOR_ID&&(s.phase==='bridge'||s.phase==='encounter');
}
export function aapaEngineeringSummary(s:GameState):string|undefined{
 if(!applicable(s))return undefined;
 const damaged=SYSTEM_IDS.filter(id=>s.ship.systems[id].integrity<3).length,hazards=allHazards(s).length;
 return 'Engineering report: Hull '+s.ship.hull+' of '+s.ship.hullMax+'. '+damaged+' damaged systems; '+hazards+' active hazards.';
}
/** Current condition, current installations, then committed net changes. No
 * inferred earlier repairs or claims that old installed equipment is still fitted. */
export function aapaEngineeringReport(s:GameState):string[]{
 const summary=aapaEngineeringSummary(s);if(!summary)return [];
 const lines=[summary,'Reactor: '+powerUsed(s)+' of '+reactorCapacity(s)+' power allocated. '+s.inventory.parts+' spare parts.',
  'Cumulative hull damage recorded: '+s.stats.hullLost+'.'];
 const affected=SYSTEM_IDS.filter(id=>s.ship.systems[id].integrity<3||(POWERED.includes(id as PoweredSystem)&&s.ship.systems[id].power===0));
 for(const id of affected){
  const sys=s.ship.systems[id];
  lines.push(SYSTEM_NAMES[id]+': integrity '+sys.integrity+' of 3.'+(POWERED.includes(id as PoweredSystem)?' Power '+sys.power+'.':'')+(sys.integrity===0?' Destroyed.':''));
 }
 for(const h of allHazards(s))lines.push('Active '+h.hazard+' in '+SYSTEM_NAMES[h.system]+'.');
 lines.push('Fitted weapon: '+ITEMS[s.equipment.weapon].name+'.');
 lines.push(s.equipment.utility?'Fitted utility: '+ITEMS[s.equipment.utility].name+'.':'No utility module fitted.');
 if(!s.equipment.upgrades.length)lines.push('No ship upgrades fitted.');
 for(const id of s.equipment.upgrades)lines.push('Fitted upgrade: '+ITEMS[id].name+'.');
 lines.push('Recorded engineering history. Only recorded changes are listed; earlier changes may be unavailable.');
 let count=0;
 for(const e of s.storyHistory.events){
  let text=e.kind==='engineering'?engineeringEventText(e.subject,e.detail):undefined;
  if(e.kind==='installation'&&ITEMS[e.subject]&&['weapon','module','upgrade'].includes(ITEMS[e.subject].category)){
   if(e.detail==='installed')text='Installed '+ITEMS[e.subject].name+'.';
   if(e.detail==='removed:utility'||e.detail==='removed:upgrade')text='Removed '+ITEMS[e.subject].name+'.';
  }
  if(text){lines.push('Turn '+e.turn+': '+text);count++;}
 }
 if(!count)lines.push('No engineering changes recorded yet.');
 return lines;
}
