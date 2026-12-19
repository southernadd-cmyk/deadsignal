/** SG03: committed expedition history, distinct from current capabilities.
 * Pure reducer support. No graph progression, UI or effects in this module. */
import { SYSTEM_IDS,SYSTEM_NAMES,type GameAction,type GameState,type Inventory,type SystemId } from './types';
import { AAPA_SECTOR_ID } from '../content/aapaRoute';

export const HISTORY_KINDS = ['recruit','death','trade','installation','training','choice','travel','battle','standing','clue','engineering'] as const;
export type HistoryKind = typeof HISTORY_KINDS[number];
export interface NarrativeEvent {
  sequence: number;
  kind: HistoryKind;
  subject: string;
  detail: string;
  turn: number;
  node: string;
}
export interface NarrativeState {
  version: 1;
  origin: 'new' | 'migrated';
  events: NarrativeEvent[];
}
export function freshNarrativeState(origin: NarrativeState['origin'] = 'new'): NarrativeState {
  return {version:1,origin,events:[]};
}
function inventoryDelta(a: Inventory,b: Inventory): string {
  return (['fuel','supplies','scrap','parts'] as const).map(k=>k+':'+(b[k]-a[k])).join(',');
}
/** Called only on a successful reducer copy. Preview copies are discarded by callers. */
export function recordNarrativeTransition(before: GameState, after: GameState, action: GameAction): void {
  const h=after.storyHistory;
  const add=(kind:HistoryKind,subject:string,detail:string)=>{
    h.events.push({sequence:h.events.length+1,kind,subject,detail,turn:after.turn,node:after.nodeId});
  };
  for(const c of after.crew){
    const old=before.crew.find(x=>x.id===c.id);
    if(!old) add('recruit',c.id,'joined');
    if(c.status==='dead' && old?.status!=='dead') add('death',c.id,'dead');
  }
  switch(action.type){
    case 'BUY': add('trade',action.item,'buy:'+(action.qty??1)+':'+inventoryDelta(before.inventory,after.inventory)); break;
    case 'SELL': add('trade',action.item,'sell:'+inventoryDelta(before.inventory,after.inventory)); break;
    case 'BUY_ITEM': case 'SELL_ITEM': add('trade',action.itemId,action.type+':'+inventoryDelta(before.inventory,after.inventory)); break;
    case 'INSTALL_ITEM': case 'EQUIP_GEAR': add('installation',action.itemId,action.type==='EQUIP_GEAR'?'gear:'+action.crewId:'installed'); break;
    case 'REMOVE_ITEM': add('installation',action.slot==='upgrade'?action.itemId:action.slot==='gear'?action.crewId:before.equipment.utility??'utility','removed:'+action.slot); break;
    case 'LEVEL_UP': add('training',action.crewId,'skill' in action.pick?'skill:'+action.pick.skill:'perk:'+action.pick.perk); break;
    case 'CHOOSE': if(before.encounter) add('choice',before.encounter.id+':'+before.encounter.sceneId,action.choiceId); break;
    case 'STORY_CHOOSE': add('choice',action.storyId,action.choiceId); break;
    case 'STORY_DECLINE': add('choice',action.storyId,'declined'); break;
  }
  if(before.nodeId!==after.nodeId || before.sectorId!==after.sectorId) add('travel',after.nodeId,after.sectorId);
  if(before.combat && action.type==='COMMIT'){
    if(after.stats.enemiesDefeated>before.stats.enemiesDefeated) add('battle',before.combat.encounterKey,'victory');
    else if(after.stats.retreats>before.stats.retreats) add('battle',before.combat.encounterKey,'retreat');
    else if(after.result?.outcome==='defeat') add('battle',before.combat.encounterKey,'defeat:'+after.result.cause);
  }
  // AAPA engineering records describe committed net changes, not attempted orders or intermediate hits.
  if(after.director&&after.sectorId===AAPA_SECTOR_ID){
    if(before.ship.hull!==after.ship.hull)add('engineering','hull',`hull:${before.ship.hull}:${after.ship.hull}`);
    for(const id of SYSTEM_IDS){
      const a=before.ship.systems[id],b=after.ship.systems[id];
      if(a.integrity!==b.integrity){
        const parts=action.type==='REPAIR'&&action.system===id?':'+(before.inventory.parts-after.inventory.parts):'';
        add('engineering',id,`integrity:${a.integrity}:${b.integrity}`+parts);
      }
      for(const [kind,old,current] of [['fire',before.ship.fires,after.ship.fires],['breach',before.ship.breaches,after.ship.breaches]] as const){
        if(old.includes(id)!==current.includes(id))add('engineering',id,kind+':'+(current.includes(id)?'added':'cleared'));
      }
    }
  }
  for(const f of ['authority','haulers','choir'] as const)
    if(before.factionStanding[f]!==after.factionStanding[f]) add('standing',f,String(after.factionStanding[f]));
  for(const c of after.clues) if(!before.clues.includes(c)) add('clue',c,'acquired');
}
/** Snapshot contains only detached current values. No purchase or rescue history inferred. */
export function narrativeCapabilities(s:GameState){
  return structuredClone({crew:s.crew.map(c=>({id:c.id,status:c.status,skills:c.skills,morale:c.morale,fatigue:c.fatigue,level:c.level,station:c.station})),
    systems:s.ship.systems,inventory:s.inventory,equipment:{weapon:s.equipment.weapon,utility:s.equipment.utility,upgrades:s.equipment.upgrades,gear:s.equipment.gear,cargo:s.equipment.cargo},
    trust:s.trust,standing:s.factionStanding,clues:s.clues,sector:s.sectorId,node:s.nodeId,phase:s.phase});
}

/** Decode only recognised engineering records; also used by save validation. */
export function engineeringEventText(subject:string,detail:string):string|undefined{
 const match=/^(hull|integrity):(\d+):(\d+)(?::([01]))?$/.exec(detail);
 const system=SYSTEM_IDS.includes(subject as SystemId)?SYSTEM_NAMES[subject as SystemId]:undefined;
 if(match){
  const [,kind,a,b,parts]=match,from=Number(a),to=Number(b);
  if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from===to)return undefined;
  if(kind==='hull')return subject==='hull'&&parts===undefined?'Hull changed from '+from+' to '+to+'.':undefined;
  if(!system||from>3||to>3||(parts!==undefined&&to<from))return undefined;
  return system+' integrity changed from '+from+' to '+to+'.'+(parts!==undefined?' Repair used '+parts+' spare part'+(parts==='1'?'':'s')+'.':'');
 }
 const hazard=/^(fire|breach):(added|cleared)$/.exec(detail);
 if(system&&hazard)return system+': '+hazard[1]+(hazard[2]==='added'?' recorded.':' cleared.');
 return undefined;
}
