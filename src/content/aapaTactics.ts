import type {GameState,Intent} from '../engine/types';
import {SYSTEM_NAMES} from '../engine/types';
import {CP_PER_ROUND,cpUsed,isAdaptive,orderLabel} from '../engine/combat';
import {allHazards,shieldCap} from '../engine/core';
import {ENEMIES} from './enemies';
import {AAPA_ROUTE} from './aapaRoute';
import {aapaCombatHandoff} from './aapaDialogue';

/** Only the active director-bound patrol qualifies. No other battle can inherit
 * this scene’s narrative, even if it happens to use the same enemy definition. */
function applicable(s:GameState):boolean{
 const d=s.director,c=s.combat,last=d?.picks.at(-1);
 return s.phase==='combat'&&s.sectorId===AAPA_ROUTE.id&&!!c&&!!d&&
  d.cursor.node==='shores.combat'&&d.battle?.key===c.encounterKey&&c.enemy.defId==='aapa_patrol'&&
  last?.scene==='shores.contact'&&last.choice==='shores.contact.3';
}
function telegraph(it:Intent):string{
 switch(it.kind){
  case 'attack':return 'The patrol is signalling a strike at '+SYSTEM_NAMES[it.target??'bridge']+'. Impact is not yet resolved.';
  case 'recharge':return 'The patrol is preparing to recharge its shields. No attack is telegraphed.';
  case 'repair':return 'The patrol is preparing weapon repairs. No attack is telegraphed.';
  case 'flee':return 'The patrol is signalling withdrawal. Escape is not yet resolved.';
 }
}
/** Short current cue, never consumes the preview or guesses the outcome. */
export function aapaTacticalCue(s:GameState):string|undefined{
 if(!applicable(s))return undefined;
 return 'Round '+s.combat!.round+', '+s.combat!.intent.name+': '+telegraph(s.combat!.intent);
}
/** Read-only tactical narrative. Current readings, queued intentions and the
 * last committed report are intentionally separate. No projection is a fact. */
export function aapaTacticalBrief(s:GameState):string[]{
 const cue=aapaTacticalCue(s);if(!cue)return [];
 const c=s.combat!,e=c.enemy,sh=s.ship,def=ENEMIES[e.defId];
 const handoff=aapaCombatHandoff(s);
 const lines=[cue,...(handoff?[handoff]:[]),
  'The custody dispute remains unresolved. The patrol’s condition does not establish the courier’s safety.',
  e.name+': hull '+e.hull+' of '+e.hullMax+', shields '+e.shield+' of '+e.shieldMax+'.',
  'Wayfarer: hull '+sh.hull+' of '+sh.hullMax+', shields '+sh.shield+' of '+shieldCap(s)+', oxygen '+sh.oxygen+' of '+sh.oxygenMax+'.'];
 if(sh.oxygen<=3)lines.push('Oxygen is critically low. Check life support and active leaks before committing more orders.');
 const hazards=allHazards(s);
 if(hazards.length)for(const h of hazards)lines.push('Active '+(h.hazard==='fire'?'fire':'breach')+' in '+SYSTEM_NAMES[h.system]+'. Damage control has not cleared it.');
 else lines.push('No active fires or breaches recorded.');
 for(const id of Object.keys(sh.systems) as (keyof typeof sh.systems)[]){
  if(sh.systems[id].integrity<3)lines.push(SYSTEM_NAMES[id]+' integrity '+sh.systems[id].integrity+' of 3.');
 }
 lines.push('Crew: '+s.crew.filter(x=>x.status==='ok').length+' conscious, '+s.crew.filter(x=>x.status==='down').length+' incapacitated, '+s.crew.filter(x=>x.status==='dead').length+' deceased.');
 lines.push('Plan: '+cpUsed(c)+' of '+CP_PER_ROUND+' command points queued. No queued order has executed yet.');
 for(const o of c.queued)lines.push('Planned, not executed: '+orderLabel(s,o)+'.');
 if(c.lastReport.length){
  lines.push('Last committed round report. These are recorded results, not the current plan.');
  for(const l of c.lastReport)lines.push('Recorded: '+l);
 }else lines.push(c.round===1?'No round has been resolved yet.':'No previous round report is available.');
 // Preserve enemy inspection information in individual readable entries.
 lines.push(isAdaptive(e.defId)?'Enemy doctrine: adaptive. The current intent is fixed once shown; later moves are forecasts.':'Enemy doctrine: fixed pattern. The enemy repeats its sequence of moves.');
 for(const p of def.pattern)lines.push('Possible enemy move: '+p.name+(p.kind==='attack'?' (base damage '+p.damage+' at '+SYSTEM_NAMES[p.target!]+(p.interruptible===false?', cannot be interrupted':'')+')':'')+'.');
 lines.push('Counterplay: '+def.counterplay);
 return lines;
}
