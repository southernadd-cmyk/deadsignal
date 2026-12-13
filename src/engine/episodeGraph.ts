/** SG05 structured episode pack. Adapters must supply validated committed outcomes.
 * Authoring script includes implementation notes: never display it directly to players. */
import raw from '../../content/dead-signal/aapa.episodes.json' with { type: 'json' };
export interface EpisodeChoice { id:string; label:string; authored:string; next:string; adapter:string }
export interface EpisodeScene {id:string;episode:string;source:string;script:string;choices:EpisodeChoice[];route?:'combat'|'contract';ending?:string}
export interface EpisodeDefinition {id:string;title:string;entry:string;optional:boolean;entryNotes:string;scenes:string[]}
export interface EpisodePack {version:1;id:string;start:string;episodes:EpisodeDefinition[];scenes:EpisodeScene[]}
export const AAPA_EPISODES=raw as EpisodePack;
export interface EpisodeCursor {node:string;resume:string|null;completed:string[]}
export type CommittedRoute = 'victory'|'retreat'|'gift_open'|'gift_closed'|'restore_independent'|'restore_limited'|'isolate_cooperative'|'isolate_solitary'|'disable';
export function episodeScene(p:EpisodePack,id:string):EpisodeScene {
  const n=p.scenes.find(s=>s.id===id);if(!n)throw Error('Unknown scene '+id);return n;
}
export function initialEpisodeCursor(p:EpisodePack):EpisodeCursor{return {node:p.start,resume:null,completed:[]};}
/** Only the director may invoke these functions following a validated adapter transaction.
 * No default adapter success and no automatic facts or rewards. */
export function advanceEpisode(p:EpisodePack,c:EpisodeCursor,choiceId:string,commit:(choice:EpisodeChoice)=>boolean,ending?:CommittedRoute):EpisodeCursor{
  const n=episodeScene(p,c.node), choice=n.choices.find(x=>x.id===choiceId);
  if(!choice)throw Error('Unknown choice '+choiceId);
  let next=choice.next,resume=c.resume;
  if(next==='@resume'){
    if(!resume)throw Error('Missing return context');
    next=resume;resume=null;
  }
  if(next==='@ending'){
    if(!ending||!['restore_independent','restore_limited','isolate_cooperative','isolate_solitary','disable'].includes(ending))throw Error('Missing committed resolution');
    next='return.'+ending;
  }
  const dest=episodeScene(p,next);
  if(!commit(choice))throw Error('Adapter rejected choice '+choiceId);
  return {node:next,resume,completed:n.episode!==dest.episode&&!c.completed.includes(n.episode)?[...c.completed,n.episode]:[...c.completed]};
}
export function enterOptionalEpisode(p:EpisodePack,c:EpisodeCursor,id:string):EpisodeCursor{
  const ep=p.episodes.find(e=>e.id===id&&e.optional);
  if(!ep||c.resume||c.completed.includes(id)||episodeScene(p,c.node).ending||episodeScene(p,c.node).route)throw Error('Optional episode unavailable');
  return {node:ep.entry,resume:c.node,completed:[...c.completed]};
}
export function resolveEpisodeRoute(p:EpisodePack,c:EpisodeCursor,outcome:CommittedRoute):EpisodeCursor{
  const n=episodeScene(p,c.node);
  const next=n.route==='combat'?(outcome==='victory'?'shores.victory':outcome==='retreat'?'shores.retreat':null):
    n.route==='contract'?(outcome==='gift_open'?'vault.gift':outcome==='gift_closed'?'vault.depart':null):null;
  if(!next)throw Error('Invalid route outcome');
  episodeScene(p,next);return {...c,node:next,completed:[...c.completed]};
}
/** Structural audit, not proof of gameplay feasibility or evidence guards. */
export function auditEpisodePack(p:EpisodePack):string[]{
  const errors:string[]=[];const ids=new Set(p.scenes.map(s=>s.id));const eps=new Set(p.episodes.map(e=>e.id));
  if(ids.size!==p.scenes.length||eps.size!==p.episodes.length||!ids.has(p.start))errors.push('Duplicate or missing IDs');
  const choices=new Set<string>();
  for(const e of p.episodes){
    if(!e.scenes.includes(e.entry)||e.scenes.some(id=>!p.scenes.some(s=>s.id===id&&s.episode===e.id)))errors.push('Episode membership '+e.id);
  }
  for(const s of p.scenes){
    if(!eps.has(s.episode)||!p.episodes.find(e=>e.id===s.episode)?.scenes.includes(s.id)||!s.script.trim())errors.push('Missing scene metadata '+s.id);
    if(Number(!!s.ending)+Number(!!s.route)+Number(s.choices.length>0)!==1)errors.push('Invalid scene kind '+s.id);
    for(const c of s.choices){
      if(choices.has(c.id)||!c.label||!c.authored||!c.adapter)errors.push('Invalid choice '+c.id);
      choices.add(c.id);
      if(!ids.has(c.next)&&!['@resume','@ending'].includes(c.next))errors.push('Broken link '+c.id);
      if(c.next==='@resume'&&!p.episodes.find(e=>e.id===s.episode)?.optional)errors.push('Invalid resume '+c.id);
    }
  }
  return errors;
}
