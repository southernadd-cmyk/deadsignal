import type {GameState} from '../engine/types';
import {SYSTEM_NAMES} from '../engine/types';
import {allHazards,ceilCrewUpkeep,systemWorking} from '../engine/core';
import {strandedState} from '../engine/travel';
import {SECTORS} from './sectors';

/** Actual current warnings only. No simulated turns, new facts, or suggested
 * choices that presume the player can afford them. Keep at most three. */
export function captainPriorities(s:GameState):string[]{
 if(s.phase!=='bridge'||s.result)return [];
 const rows:string[]=[];
 const hazards=allHazards(s);
 if(s.ship.oxygen<=3||!systemWorking(s,'life_support')){
  rows.push('Priority: '+(s.ship.oxygen<=3?'Oxygen is low ('+s.ship.oxygen+' of '+s.ship.oxygenMax+'). ':'')+
   (!systemWorking(s,'life_support')?'Life support is not working. ':'')+'Review Ship systems before jumping.');
 }
 if(hazards.length){
  const h=hazards[0];
  rows.push('Priority: '+(h.hazard==='fire'?'Fire':'Breach')+' in '+SYSTEM_NAMES[h.system]+
   (hazards.length>1?'; '+(hazards.length-1)+' other active hazard'+(hazards.length===2?'':'s'):'')+'. Review Ship systems.');
 }
 const down=s.crew.filter(c=>c.status==='down').sort((a,b)=>b.downJumps-a.downJumps);
 if(down.length)rows.push('Priority: '+down[0].name+' is incapacitated'+(down.length>1?'; '+(down.length-1)+' other crew incapacitated':'')+'. Review treatment in Crew before jumping.');
 if(s.ship.hull<=10)rows.push('Priority: Hull is critical ('+s.ship.hull+' of '+s.ship.hullMax+'). Review repairs.');
 if(s.ship.systems.bridge.integrity===0)rows.push('Priority: The bridge is destroyed. Repair it before jumping.');
 if(strandedState(s)==='tow')rows.push('Priority: No affordable jump. Call the emergency tow from the Bridge or Navigate.');
 const upkeep=ceilCrewUpkeep(s);
 if(s.inventory.supplies<upkeep)rows.push('Priority: Supplies '+s.inventory.supplies+' of '+upkeep+' needed for the next jump. Review supplies before departing.');
 return rows.slice(0,3);
}

/** Short read-only recap for the ordinary Hub campaigns. */
export function captainBrief(s:GameState):string[]{
 if(s.phase!=='bridge'||s.result||s.director)return [];
 const sector=SECTORS[s.sectorId],node=sector?.nodes[s.nodeId];
 if(!node)return [];
 const latest=s.log.at(-1);
 return [
  'Captain’s log, jump '+s.turn+'. '+s.ship.name+' is at '+node.name+'.',
  'Current objective: '+sector.goal,
  ...captainPriorities(s),
  ...(latest?['Latest recorded event: '+latest.text]:[]),
  'Ship condition: Hull '+s.ship.hull+' of '+s.ship.hullMax+'. Oxygen '+s.ship.oxygen+' of '+s.ship.oxygenMax+'.',
  'Stores: '+s.inventory.fuel+' fuel, '+s.inventory.supplies+' supplies, '+s.inventory.parts+' spare parts.'
 ];
}
