import {newGame,resolve} from '../../src/engine/game';
import {directorTravelChoice} from '../../src/engine/storyDirector';
import {validateState,wrap,unwrap} from '../../src/storage/save';
import type {GameAction,GameState} from '../../src/engine/types';

export const endingIds=['isolate_solitary','restore_limited','disable','restore_independent','isolate_cooperative'] as const;
export type EndingId=typeof endingIds[number];
export function endingPending(ending:EndingId,observe?:(before:GameState,action:GameAction,after:GameState)=>void,opening?:'call.berth.1'|'call.berth.2'|'call.berth.3'){
 let s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 const step=(a:GameAction)=>{
  const before=s;
  const r=resolve(s,a);
  if(r.error)throw Error(JSON.stringify(a)+' at '+s.director?.cursor.node+': '+r.error);
  s=r.state;
  const invalid=validateState(s);if(invalid)throw Error(JSON.stringify(a)+': '+invalid);
  const loaded=unwrap(wrap(s));
  if(loaded.error)throw Error(loaded.error);
  s=loaded.state!;
  observe?.(before,a,s);
 };
 const choose=(choiceId:string)=>step({type:'DIRECTOR_CHOOSE',choiceId});
 const depart=()=>{
  const leg=directorTravelChoice(s);
  if(!leg)throw Error('Departure unavailable at '+s.director?.cursor.node);
  step({type:'DIRECTOR_DEPART',choiceId:leg.id});
  step({type:'JUMP',to:leg.destination});
  if(s.phase==='encounter')step({type:'LEAVE'});
 };
 choose(opening??(ending==='restore_independent'?'call.berth.2':'call.berth.3'));depart();
 choose('ferryman.contact.4');depart();
 choose('golden.offer.3');choose('golden.contract.2');
 if(ending==='isolate_cooperative'){
  step({type:'DIRECTOR_OPTIONAL',episodeId:'04'});
  choose('lotus.clinic.1');choose('lotus.witness.2');choose('lotus.end.1');
  step({type:'DIRECTOR_OPTIONAL',episodeId:'09'});
  choose('mine.hail.1');choose('mine.trade.2');choose('mine.end.1');
 }
 depart();
 choose('labyrinth.entry.4');choose('labyrinth.workers.3');
 choose(ending==='restore_independent'?'labyrinth.audit.1':'labyrinth.audit.3');depart();
 choose('other.entry.3');choose('other.review.2');depart();
 choose('shores.contact.4');depart();
 choose(ending==='restore_independent'?'vault.arrival.2':'vault.arrival.1');
 choose('vault.report.3');choose('vault.dispatch.2');choose('vault.liability.3');choose('vault.copy.3');
 step({type:'DIRECTOR_CONTRACT'});depart();
 choose('finale.approach.2');choose(ending==='restore_independent'?'finale.review.1':'finale.review.2');
 choose(ending==='isolate_cooperative'?'finale.aid.1':'finale.aid.2');
 if(ending.startsWith('restore')){
  choose('finale.decision.1');choose('finale.test.1');
 }else if(ending==='disable'){
  choose('finale.decision.3');choose('finale.shutdown.1');
 }else choose('finale.decision.2');
 choose('return.report.3');
 return s;
}
