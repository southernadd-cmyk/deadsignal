import {describe,it,expect} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import {directorTravelChoice,availableDirectorChoices,directorEnding} from '../src/engine/storyDirector';
import {validateState,wrap,unwrap} from '../src/storage/save';
import type {GameAction} from '../src/engine/types';

function voyage(ending:'isolate_solitary'|'restore_limited'|'disable'|'restore_independent'|'isolate_cooperative'){
 let s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 const step=(a:GameAction)=>{
  const r=resolve(s,a);
  expect(r.error,JSON.stringify(a)+' at '+s.director?.cursor.node).toBeNull();
  s=r.state;
  expect(validateState(s),JSON.stringify(a)).toBeNull();
  const loaded=unwrap(wrap(s));
  expect(loaded.error).toBeNull();
  s=loaded.state!;
 };
 const choose=(choiceId:string)=>step({type:'DIRECTOR_CHOOSE',choiceId});
 const depart=()=>{
  const leg=directorTravelChoice(s)!;
  expect(leg).not.toBeNull();
  step({type:'DIRECTOR_DEPART',choiceId:leg.id});
  step({type:'JUMP',to:leg.destination});
  if(s.phase==='encounter')step({type:'LEAVE'});
 };
 choose(ending==='restore_independent'?'call.berth.2':'call.berth.3');depart();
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
 choose('return.report.3');choose('return.personal.1');
 expect(s.phase).toBe('ended');
 expect(directorEnding(s.director!)).toBe(ending);
 expect(s.director!.cursor.node).toBe('return.'+ending);
 expect(s.stats.jumps).toBe(7);
 return s;
}
describe('SG07 complete expedition through public reducer',()=>{
 for(const ending of ['isolate_solitary','restore_limited','disable','restore_independent','isolate_cooperative'] as const)
  it('reaches '+ending+' without editing state, validating every save',()=>voyage(ending));
 it('cannot apply narrative actions to legacy runs',()=>{
  const s=newGame({seed:42,difficulty:'standard',mode:'slice'});
  expect(resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.3'}).state).toBe(s);
 });
 it('unapproved jump is rejected before expenditure',()=>{
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  expect(availableDirectorChoices(s).length).toBe(3);
  const r=resolve(s,{type:'JUMP',to:'aapa:courier'});
  expect(r.error).not.toBeNull();expect(r.state).toBe(s);
 });
});
