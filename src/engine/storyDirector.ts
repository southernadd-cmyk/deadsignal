/** SG06A: persistent director and explicitly supported local narrative transactions.
 * Not enabled by any live game mode. Travel, combat, custody and external NPC adapters
 * must be implemented before their choices are registered. No generic success fallback. */
import { AAPA_EPISODES as pack, advanceEpisode, enterOptionalEpisode, episodeScene, initialEpisodeCursor, resolveEpisodeRoute } from './episodeGraph';
import { AAPA_SECTOR_ID, STORY_TRAVEL_LEGS } from '../content/aapaRoute';
import type { EpisodeCursor } from './episodeGraph';
import { narrativeSafeStop, predicatesMet } from './storyDispatch';
import type { NarrativePredicate } from './storyDispatch';
import type { GameState, Inventory } from './types';

export interface DirectorState {
  version:1;
  cursor:EpisodeCursor;
  facts:string[];
  picks:{scene:string;choice:string}[];
  pendingTravel?:{choice:string;afterSequence:number};
}
export function freshDirector():DirectorState {
  return {version:1,cursor:initialEpisodeCursor(pack),facts:[],picks:[]};
}
interface Adapter {
  requires?:NarrativePredicate[];
  facts?:string[];
  needsFacts?:string[];
  cost?:Partial<Inventory>;
  result:string;
  preview:string;
}
const adapters:Record<string,Adapter>={
  'call.berth.1':{facts:['evidence.dispatch_receipt'],preview:'Free. Retain the provisional dispatch receipt.',result:'Bell: Here is the original allocation. Someone has already marked the inspection complete.'},
  'call.berth.2':{facts:['evidence.convoy_manifest','contact.voss'],preview:'Free. Request independent civilian records.',result:'Voss: There are seven passengers on my signed manifest. The gateway lists six. I am sending the paper copy.'},
  'call.berth.3':{preview:'Free. No additional evidence.',result:'Bell: Keep the transmission. We can argue about its timestamp after you reach the gateway.'},
  'golden.offer.3':{facts:['evidence.public_bulletin'],preview:'Free. Retain the public maintenance bulletin.',result:'Ren: Then take the public maintenance bulletin. It will take longer, but it is yours.'},
  'golden.contract.2':{facts:['contract.services_declined'],preview:'No broker access or new service commitment.',result:'Jo files a copy of the refusal.'},
  'lotus.clinic.1':{cost:{supplies:1},facts:['lotus.care_provided'],preview:'Spend one supply on ordinary care.',result:'Jo provides a meal and a private berth.'},
  'lotus.clinic.3':{preview:'Free. No additional evidence.',result:'Jo: I will look after her.'},
  'lotus.witness.2':{preview:'No testimony requested.',result:'The patient remains in Jo’s care.'},
  'lotus.end.1':{facts:['lotus.completed'],preview:'Return to the suspended scene.',result:'You return to the dock.'},
  'gift.offer.3':{facts:['gift.declined'],preview:'No cost or obligation.',result:'Ren: Fair enough. I will keep the offer on file.'},
  'gift.end.1':{facts:['gift.completed'],preview:'Return to the suspended scene.',result:'You return to the dock.'},
  'labyrinth.entry.2':{requires:[{kind:'skill',skill:'engineering',minimum:2}],facts:['labyrinth.engineer_route'],preview:'Requires an available engineer with skill two or higher.',result:'The crew tests the junction against physical reference marks.'},
  'labyrinth.entry.4':{preview:'Free. Leave the side archive unexamined.',result:'You reach the workers through the offline emergency entrance.'},
  'labyrinth.workers.3':{preview:'Free. Evacuation remains unresolved.',result:'Edda: Take your time with the records. Just remember we are still in here.'},
  'labyrinth.audit.3':{facts:['evidence.station_observation'],preview:'Retain only a non-personal observation.',result:'A summary notes the apparent order of events.'},
  'other.entry.3':{facts:['other.privacy_respected'],preview:'No new personal evidence.',result:'Jo keeps the records in private custody.'},
  'other.review.2':{preview:'No additional evidence or imposed identity.',result:'The subject retains control of their copies.'},
  'broken.entry.2':{facts:['broken.offline'],preview:'No remote access; ordinary care continues.',result:'Jo continues offline assessment.'},
  'broken.end.1':{facts:['broken.completed'],preview:'Return to the suspended scene.',result:'You leave the clinic.'},
  'mine.hail.4':{facts:['mine.departed'],preview:'No resource change.',result:'You leave the memorial boundary undisturbed.'},
  'mine.end.1':{facts:['mine.completed'],preview:'Return to the suspended scene.',result:'The outer berth lights remain lit.'},
  'shores.hearing.3':{preview:'Withdraw without a judgement.',result:'Both statements remain unresolved.'},
  'vault.arrival.1':{facts:['evidence.isolation_report'],preview:'Free. Retain the signed offline report.',result:'Tavi retrieves a signed printout.'},
  'vault.report.3':{preview:'Free. No independent diagnostic test.',result:'The report is copied to an isolated journal.'},
  'vault.dispatch.1':{needsFacts:['evidence.dispatch_receipt'],facts:['evidence.dispatch_explained'],preview:'Compare the original receipt and allocation ledger.',result:'The two independent copies agree.'},
  'vault.dispatch.2':{facts:['evidence.dispatch_ledger'],preview:'Free. Retain the archive explanation.',result:'Tavi provides the dated non-personal extract.'},
  'vault.liability.3':{facts:['evidence.liability_summary'],preview:'Retain aggregate observations only.',result:'The claim count is retained with its limitations.'},
  'vault.copy.3':{preview:'Retain only the investigation summary.',result:'Your journal retains the summary and its provenance.'},
  'sirens.signal.3':{preview:'No cost or evidence acquisition.',result:'The buoy continues listening.'},
  'sirens.end.1':{facts:['sirens.completed'],preview:'Return to the suspended scene.',result:'You resume the expedition.'},
  'finale.review.2':{preview:'No claim of independent oversight.',result:'The controller and expedition log the limits of the available evidence.'},
  'finale.aid.2':{preview:'No new commitments.',result:'No additional route is promised.'},
  'finale.shutdown.2':{preview:'Cancel without changing the subsystem.',result:'The subsystem remains isolated.'}
};
const optionalWindows:Record<string,readonly string[]>={
 '04':['golden.depart'],'05':['golden.depart'],'08':['other.exit'],'09':['golden.depart','other.exit'],'12':['vault.depart']
};
export function availableDirectorChoices(s:GameState):{id:string;label:string;preview:string}[]{
  const d=s.director;
  if(!d||d.pendingTravel||!narrativeSafeStop(s))return [];
  return episodeScene(pack,d.cursor.node).choices.flatMap(c=>{
    const a=Object.hasOwn(adapters,c.id)?adapters[c.id]:undefined;
    if(!a||!predicatesMet(s,a.requires??[])||!(a.needsFacts??[]).every(f=>d.facts.includes(f)))return [];
    if(Object.entries(a.cost??{}).some(([k,v])=>s.inventory[k as keyof Inventory]<v))return [];
    return [{id:c.id,label:c.label,preview:a.preview}];
  });
}
export function availableOptionalEpisodes(s:GameState):string[]{
 const d=s.director;
 if(!d||d.pendingTravel||!narrativeSafeStop(s)||d.cursor.resume)return [];
 return Object.entries(optionalWindows).filter(([id,nodes])=>nodes.includes(d.cursor.node)&&!d.cursor.completed.includes(id)).map(([id])=>id);
}
/** Atomic on a detached reducer copy. Caller must use returned state, never mutate input. */
export function directorChoose(s:GameState,id:string):{state:GameState;result:string|null;error:string|null}{
 if(!availableDirectorChoices(s).some(c=>c.id===id))return {state:s,result:null,error:'Narrative choice unavailable.'};
 const next=structuredClone(s),d=next.director!,a=adapters[id];
 const scene=d.cursor.node;
 d.cursor=advanceEpisode(pack,d.cursor,id,()=>true);
 for(const [k,v] of Object.entries(a.cost??{}))next.inventory[k as keyof Inventory]-=v;
 d.facts=[...new Set([...d.facts,...(a.facts??[])])].sort();
 d.picks.push({scene,choice:id});
 return {state:next,result:a.result,error:null};
}
export function directorEnterOptional(s:GameState,id:string):GameState{
 if(!availableOptionalEpisodes(s).includes(id))throw Error('Optional episode unavailable');
 const next=structuredClone(s);
 next.director!.cursor=enterOptionalEpisode(pack,next.director!.cursor,id);
 return next;
}
/** Contract routing is derived from committed local facts, not a caller-selected result.
 * Combat routing remains disabled until a unique authored encounter binding exists. */
export function directorRouteContract(s:GameState):GameState{
 if(!s.director||!narrativeSafeStop(s)||s.director.cursor.node!=='vault.contract_gate')throw Error('Contract routing unavailable');
 const next=structuredClone(s),d=next.director!;
 const open=d.facts.includes('gift.accepted')&&!['gift.fulfilled','gift.released','gift.disputed','gift.pending_review'].some(f=>d.facts.includes(f));
 d.cursor=resolveEpisodeRoute(pack,d.cursor,open?'gift_open':'gift_closed');
 return next;
}
export function directorProblem(d:DirectorState):string|null{
 if(!d||d.version!==1||!d.cursor||!Array.isArray(d.cursor.completed)||!Array.isArray(d.facts)||!Array.isArray(d.picks))return 'Invalid director shape';
 const nodes=new Set(pack.scenes.map(n=>n.id)),eps=new Set(pack.episodes.map(e=>e.id));
 if(!nodes.has(d.cursor.node)||(d.cursor.resume!==null&&!nodes.has(d.cursor.resume)))return 'Unknown director node';
 const ep=pack.episodes.find(e=>e.id===episodeScene(pack,d.cursor.node).episode)!;
 if(ep.optional!==(d.cursor.resume!==null))return 'Invalid optional return context';
 if(d.cursor.resume!==null&&pack.episodes.find(e=>e.id===episodeScene(pack,d.cursor.resume!).episode)?.optional)return 'Nested optional context';
 if(new Set(d.cursor.completed).size!==d.cursor.completed.length||d.cursor.completed.some(id=>!eps.has(id)))return 'Invalid completed episodes';
 const knownFacts=new Set([...Object.values(adapters).flatMap(a=>a.facts??[]),...STORY_TRAVEL_LEGS.flatMap(l=>l.fact?[l.fact]:[])]);
 if(new Set(d.facts).size!==d.facts.length||d.facts.some(f=>!knownFacts.has(f)))return 'Unknown director fact';
 if(d.picks.some(p=>!p||!nodes.has(p.scene)||!episodeScene(pack,p.scene).choices.some(c=>c.id===p.choice)||!Object.hasOwn(adapters,p.choice)&&!STORY_TRAVEL_LEGS.some(l=>l.choice===p.choice)))return 'Invalid director pick';
 if(d.pendingTravel){
  const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===d.pendingTravel!.choice);
  if(!leg||!episodeScene(pack,d.cursor.node).choices.some(c=>c.id===leg.choice)||d.cursor.resume||!Number.isInteger(d.pendingTravel.afterSequence)||d.pendingTravel.afterSequence<0)return 'Invalid pending travel';
 }
 return null;
}

/** A departure choice authorises the existing Navigate screen; it does not move the ship. */
export function directorTravelChoice(s:GameState):{id:string;destination:string}|null{
 const d=s.director;
 if(!d||s.sectorId!==AAPA_SECTOR_ID||d.pendingTravel||d.cursor.resume||!narrativeSafeStop(s))return null;
 const leg=STORY_TRAVEL_LEGS.find(l=>l.from===s.nodeId&&episodeScene(pack,d.cursor.node).choices.some(c=>c.id===l.choice));
 return leg?{id:leg.choice,destination:leg.to}:null;
}
export function directorDepart(s:GameState,id:string):GameState{
 if(directorTravelChoice(s)?.id!==id)throw Error('Departure unavailable');
 const next=structuredClone(s);
 next.director!.pendingTravel={choice:id,afterSequence:s.storyHistory.events.length};
 return next;
}
/** Only an authorised destination is reachable while this campaign is active. */
export function directorJumpProblem(s:GameState,to:string):string|null{
 if(s.sectorId!==AAPA_SECTOR_ID)return null;
 const pending=s.director?.pendingTravel;
 const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===pending?.choice);
 return leg&&leg.from===s.nodeId&&leg.to===to?null:'Complete the current story and authorise departure first.';
}
/** Reducer-only: safe arrival after a new recorded travel event. Dock encounters can
 * delay arrival until LEAVE; the saved pending leg survives that interruption. */
export function directorArrive(s:GameState):void{
 const d=s.director,pending=d?.pendingTravel;
 if(!d||!pending||s.sectorId!==AAPA_SECTOR_ID||!narrativeSafeStop(s))return;
 const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===pending.choice);
 if(!leg||s.nodeId!==leg.to)return;
 const arrived=s.storyHistory.events.some(e=>e.sequence>pending.afterSequence&&e.kind==='travel'&&e.subject===leg.to&&e.detail===AAPA_SECTOR_ID);
 if(!arrived)return;
 const scene=d.cursor.node;
 d.cursor=advanceEpisode(pack,d.cursor,leg.choice,()=>true);
 d.picks.push({scene,choice:leg.choice});
 if(leg.fact)d.facts=[...new Set([...d.facts,leg.fact])].sort();
 delete d.pendingTravel;
}
