/** SG04: deterministic opportunity dispatch. No resource effects, dialogue or automatic scene entry. */
import { MODULES } from '../content/equipment';
import { skillBonusActive } from './core';
import type { GameState, Inventory, SkillId, SystemId, ClueId, FactionId } from './types';
import type { HistoryKind, NarrativeEvent } from './storyHistory';

export const OPPORTUNITY_KINDS = ['memorial','battle_debrief','trade_followup','recruit_followup'] as const;
export type OpportunityKind = typeof OPPORTUNITY_KINDS[number];
export interface Opportunity {
  sourceSequence: number;
  kind: OpportunityKind;
  dueJump: number;
  status: 'pending' | 'ready' | 'consumed';
}
export interface StoryDispatch {
  version: 1;
  cursor: number;
  opportunities: Opportunity[];
}
export function freshStoryDispatch(cursor=0): StoryDispatch {
  return {version:1,cursor,opportunities:[]};
}
export type NarrativePredicate =
  | {kind:'history'; event:HistoryKind; subject?:string; detail?:string}
  | {kind:'skill'; skill:SkillId; minimum:number}
  | {kind:'crew'; id:string; status:'ok'|'down'|'dead'}
  | {kind:'resource'; resource:keyof Inventory; minimum:number}
  | {kind:'module'; id:string}
  | {kind:'clue'; id:ClueId}
  | {kind:'standing'; faction:FactionId; minimum:number}
  | {kind:'storyFlag'; id:string}
  | {kind:'safeStop'};
export function narrativeSafeStop(s:GameState):boolean {
  return s.phase==='bridge' && !s.result && !s.combat &&
    !s.ship.fires.length && !s.ship.breaches.length;
}
export function predicateMet(s:GameState,p:NarrativePredicate):boolean {
  switch(p.kind){
    case 'history':return s.storyHistory.events.some(e=>e.kind===p.event && (p.subject===undefined||e.subject===p.subject) && (p.detail===undefined||e.detail===p.detail));
    case 'skill':return s.crew.some(c=>skillBonusActive(c,p.skill,p.minimum));
    case 'crew':return s.crew.some(c=>c.id===p.id&&c.status===p.status);
    case 'resource':return s.inventory[p.resource]>=p.minimum;
    case 'module':{
      if(s.equipment.utility!==p.id)return false;
      const def=MODULES[p.id];
      if(!def)return false;
      const params=def.effect.params;
      const host=s.ship.systems[params.system as SystemId];
      const power=params.powerSystem===null?null:s.ship.systems[params.powerSystem as SystemId];
      return !!host && host.integrity>=(params.minIntegrity??1) &&
        (params.powerSystem===null|| (!!power&&power.integrity>0&&power.power>=params.power));
    }
    case 'clue':return s.clues.includes(p.id);
    case 'standing':return s.factionStanding[p.faction]>=p.minimum;
    case 'storyFlag':return s.storyFlags.includes(p.id);
    case 'safeStop':return narrativeSafeStop(s);
  }
}
export function predicatesMet(s:GameState,all:readonly NarrativePredicate[]):boolean {
  return all.every(p=>predicateMet(s,p));
}
/** Fixed, bounded rule table. Each source event produces at most one opportunity.
 * No claim that a trade created a contract, a battle saved a civilian, or a death left a recording. */
export function opportunityRule(e:NarrativeEvent):{kind:OpportunityKind;delay:number}|null {
  switch(e.kind){
    case 'death':return {kind:'memorial',delay:0};
    case 'battle':return e.detail==='victory'||e.detail==='retreat'?{kind:'battle_debrief',delay:0}:null;
    case 'trade':return {kind:'trade_followup',delay:1};
    case 'recruit':return {kind:'recruit_followup',delay:1};
    default:return null;
  }
}
/** Called after accepted actions only. Cursor is persisted with history; no replay on migration.
 * A ready opportunity is not a committed scene or consequence. */
export function dispatchNarrative(s:GameState):void {
  const d=s.storyDispatch;
  for(const e of s.storyHistory.events.slice(d.cursor)){
    const rule=opportunityRule(e);
    if(rule&&!s.tutorial&&!s.result) d.opportunities.push({
      sourceSequence:e.sequence,kind:rule.kind,dueJump:s.stats.jumps+rule.delay,status:'pending'
    });
    d.cursor=e.sequence;
  }
  if(!narrativeSafeStop(s))return;
  for(const o of d.opportunities)
    if(o.status==='pending'&&s.stats.jumps>=o.dueJump)o.status='ready';
}
/** Read-only candidate list. A consumer must recheck authored predicates at acceptance. */
export function readyOpportunities(s:GameState):Opportunity[] {
  if(!narrativeSafeStop(s))return [];
  return s.storyDispatch.opportunities.filter(o=>o.status==='ready').map(o=>({...o}));
}
/** Internal director adapter. Public acknowledgement must validate the specific
 * source and authored context before calling on a detached reducer state. No automatic rewards. */
export function consumeOpportunity(s:GameState,sourceSequence:number,requires:readonly NarrativePredicate[]=[]):boolean {
  if(!narrativeSafeStop(s)||!predicatesMet(s,requires))return false;
  const o=s.storyDispatch.opportunities.find(x=>x.sourceSequence===sourceSequence&&x.status==='ready');
  if(!o)return false;
  o.status='consumed';
  return true;
}
