/** SG03: committed expedition history, distinct from current capabilities.
 * Pure reducer support. No graph progression, UI or effects in this module. */
import type { GameAction, GameState, Inventory } from './types';

export const HISTORY_KINDS = ['recruit','death','trade','installation','training','choice','travel','battle','standing','clue'] as const;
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
