import {describe,it,expect} from 'vitest';
import {aapaFollowupEntries} from '../src/content/aapaFollowups';
import {aapaJournalPages} from '../src/content/aapaJournal';
import {newGame,resolve,actionProblem} from '../src/engine/game';
import {recordNarrativeTransition} from '../src/engine/storyHistory';
import {dispatchNarrative} from '../src/engine/storyDispatch';
import {wrap,unwrap} from '../src/storage/save';
import type {GameState} from '../src/engine/types';
import {brokerGift} from './fixtures/aapaTrading';
import {patrolRetreated,patrolVictory,unavailableCrew} from './fixtures/aapaCrew';
import {tradeFollowup,recruitFollowup} from './fixtures/aapaFollowups';

function acknowledge(s:GameState,sequence:number){
 return resolve(s,{type:'DIRECTOR_FOLLOWUP',sourceSequence:sequence});
}
describe('STORY05f persistent follow-up acknowledgements',()=>{
 it('defers a real trade until the next safe arrival; preview and reads never consume it',()=>{
  const pending=brokerGift('gift.offer.2'),p=aapaFollowupEntries(pending).find(x=>x.kind==='trade_followup')!;
  expect(p.status).toBe('pending');expect(p.canAcknowledge).toBe(false);
  expect(acknowledge(pending,p.sourceSequence).state).toBe(pending);
  const ready=tradeFollowup(),entry=aapaFollowupEntries(ready).find(x=>x.kind==='trade_followup')!;
  expect(entry.sourceSequence).toBe(p.sourceSequence);expect(entry.status).toBe('ready');
  expect(entry.text).toContain('ordinary receipt');expect(entry.canAcknowledge).toBe(true);
  const snapshot=structuredClone(ready);
  expect(actionProblem(ready,{type:'DIRECTOR_FOLLOWUP',sourceSequence:entry.sourceSequence})).toBeNull();
  aapaJournalPages(ready,'followups').pop();entry.text='fake';
  expect(ready).toEqual(snapshot);
 });
 it('acknowledges exactly once and changes nothing except the persisted opportunity status',()=>{
  const s=tradeFollowup(),entry=aapaFollowupEntries(s)[0],snapshot=structuredClone(s);
  const expected=structuredClone(s);expected.storyDispatch.opportunities.find(o=>o.sourceSequence===entry.sourceSequence)!.status='consumed';
  const r=acknowledge(s,entry.sourceSequence);
  expect(r.error).toBeNull();expect(r.state).toEqual(expected);expect(r.events).toEqual([]);
  expect(s).toEqual(snapshot);
  const loaded=unwrap(wrap(r.state)).state!;
  expect(aapaFollowupEntries(loaded)[0]).toMatchObject({status:'consumed',canAcknowledge:false});
  expect(aapaJournalPages(loaded,'followups').join(' ')).toContain('Acknowledged.');
  expect(acknowledge(loaded,entry.sourceSequence).error).toBeTruthy();
  expect(acknowledge(loaded,entry.sourceSequence).state).toBe(loaded);
  dispatchNarrative(loaded);
  expect(loaded.storyDispatch).toEqual(expected.storyDispatch);
 });
 it('keeps recruitment, trade and bound battle follow-ups independent',()=>{
  const recruit=recruitFollowup(),entries=aapaFollowupEntries(recruit),e=entries.find(x=>x.kind==='recruit_followup')!;
  expect(e.text).toContain('Sana Mori joined');expect(e.canAcknowledge).toBe(true);
  const next=acknowledge(recruit,e.sourceSequence).state;
  expect(aapaFollowupEntries(next).filter(x=>x.sourceSequence!==e.sourceSequence)).toEqual(entries.filter(x=>x.sourceSequence!==e.sourceSequence));
  for(const [s,phrase] of [[patrolRetreated(),'withdrew'],[patrolVictory(),'safety remains unverified']] as const){
   const entry=aapaFollowupEntries(s).find(x=>x.kind==='battle_debrief')!;
   expect(entry.text).toContain(phrase);expect(entry.canAcknowledge).toBe(true);
   expect(acknowledge(s,entry.sourceSequence).error).toBeNull();
  }
 });
 it('remembers a recorded loss without inventing a recording or inferring death from current status',()=>{
  const before=newGame({seed:42,difficulty:'story',mode:'aapa'}),after=structuredClone(before);
  const c=after.crew[0];c.status='dead';c.hp=0;c.station=null;
  // Isolate the net-transition recorder; the casualty is a controlled fixture,
  // not a claim of a naturally played loss on this seed.
  expect(aapaFollowupEntries(unavailableCrew())).toEqual([]);
  recordNarrativeTransition(before,after,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.3'});
  dispatchNarrative(after);
  const memorial=aapaFollowupEntries(after)[0];
  expect(memorial.kind).toBe('memorial');expect(memorial.text).toContain(c.name+' was lost');
  expect(memorial.text).toContain('does not establish a personal recording');
  expect(acknowledge(after,memorial.sourceSequence).error).toBeNull();
 });
 it('rejects unsafe, premature, wrong-context, duplicate and unknown-source actions without mutation',()=>{
  const s=tradeFollowup(),sequence=aapaFollowupEntries(s)[0].sourceSequence;
  const fire=structuredClone(s);fire.ship.fires=['cargo'];
  const missing=structuredClone(s);missing.storyHistory.events=missing.storyHistory.events.filter(e=>e.sequence!==sequence);
  const unsupported=structuredClone(s);unsupported.storyHistory.events.find(e=>e.sequence===sequence)!.detail='unrecognised';
  const duplicate=structuredClone(s);duplicate.storyDispatch.opportunities.push({...duplicate.storyDispatch.opportunities[0]});
  const premature=structuredClone(s);premature.storyDispatch.opportunities[0].dueJump=s.stats.jumps+1;
  const travelling=structuredClone(s);travelling.director!.pendingTravel={choice:'golden.depart.1',afterSequence:0};
  for(const invalid of [fire,missing,unsupported,duplicate,premature,travelling,{...s,phase:'combat' as const},{...s,phase:'encounter' as const},{...s,phase:'ended' as const},newGame({seed:42,difficulty:'story',mode:'slice'})]){
   const snap=structuredClone(invalid),result=acknowledge(invalid,sequence);
   expect(result.error).toBeTruthy();expect(result.state).toBe(invalid);expect(invalid).toEqual(snap);
  }
  expect(acknowledge(s,99999).error).toBeTruthy();
  const battle=patrolRetreated(),e=aapaFollowupEntries(battle).find(x=>x.kind==='battle_debrief')!;
  delete battle.director!.battleReport;
  expect(acknowledge(battle,e.sourceSequence).error).toBeTruthy();
 });
});
