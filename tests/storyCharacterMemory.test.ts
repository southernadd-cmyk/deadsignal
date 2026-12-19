import {describe,it,expect} from 'vitest';
import {aapaCharacterMemoryLines} from '../src/content/aapaCharacterMemory';
import {availableDirectorChoices} from '../src/engine/storyDirector';
import {newGame,resolve} from '../src/engine/game';
import {wrap,unwrap} from '../src/storage/save';
import {clinicMemory,brokerMemory,memorySnapshots} from './fixtures/aapaCharacterMemory';

describe('STORY05c recurring character memory',()=>{
 it('Jo remembers the actual clinic decision, never an unvisited encounter',()=>{
  expect(aapaCharacterMemoryLines(clinicMemory('care'))[0]).toContain('made room for someone to be cared for');
  expect(aapaCharacterMemoryLines(clinicMemory('compare'))[0]).toContain('Permission to compare two records');
  expect(aapaCharacterMemoryLines(clinicMemory('leave'))[0]).toContain('left the patient in my care');
  expect(aapaCharacterMemoryLines(clinicMemory('skip'))).toEqual([]);
 });
 it('Ren recalls the accepted agreement only at its real later review',()=>{
  const open=brokerMemory('gift.offer.1');
  expect(open.director!.cursor.node).toBe('vault.gift');
  expect(aapaCharacterMemoryLines(open)[0]).toContain('discounted parts');
  for(const c of ['gift.offer.2','gift.offer.3'] as const){
   const closed=brokerMemory(c);
   expect(closed.director!.cursor.node).toBe('vault.depart');
   expect(aapaCharacterMemoryLines(closed)).toEqual([]);
  }
 });
 it('connects the archive report, review acknowledgement and distinct initial briefings',()=>{
  const independent=memorySnapshots('restore_independent'),solitary=memorySnapshots('isolate_solitary');
  expect(aapaCharacterMemoryLines(independent['finale.review'])[0]).toContain('my earlier request');
  expect(aapaCharacterMemoryLines(independent['finale.aid'])[0]).toContain('Voss, review acknowledgement');
  expect(aapaCharacterMemoryLines(solitary['finale.aid'])).toEqual([]);
  expect(aapaCharacterMemoryLines(independent['return.report'])[0]).toContain('asked for civilian records');
  expect(aapaCharacterMemoryLines(solitary['return.report'])[0]).toContain('agreed to investigate');
  expect(aapaCharacterMemoryLines(memorySnapshots('isolate_solitary','call.berth.1')['return.report'])[0]).toContain('original allocation');
 });
 it('Rima acknowledges the actual committed route, not a delivery or an offer alone',()=>{
  const cooperative=memorySnapshots('isolate_cooperative');
  expect(aapaCharacterMemoryLines(cooperative['finale.aid'])).toEqual([]);
  expect(aapaCharacterMemoryLines(cooperative['finale.decision'])[0]).toContain('still have to make the first delivery');
  expect(aapaCharacterMemoryLines(memorySnapshots('isolate_solitary')['finale.decision'])).toEqual([]);
 });
 it('suppresses missing, inconsistent or out-of-order evidence, wrong location and unavailable context',()=>{
  const s=memorySnapshots('restore_independent')['finale.aid'];
  const noFact=structuredClone(s);noFact.director!.facts=noFact.director!.facts.filter(f=>f!=='contact.voss');
  const noPick=structuredClone(s);noPick.director!.picks=noPick.director!.picks.filter(p=>p.choice!=='call.berth.2');
  const noEvent=structuredClone(s);noEvent.storyHistory.events=noEvent.storyHistory.events.filter(e=>e.detail!=='call.berth.2');
  const swapped=structuredClone(s);const first=swapped.storyHistory.events.find(e=>e.detail==='call.berth.2')!,last=swapped.storyHistory.events.find(e=>e.detail==='finale.review.1')!;
  [first.sequence,last.sequence]=[last.sequence,first.sequence];
  for(const invalid of [noFact,noPick,noEvent,swapped,{...s,nodeId:'aapa:registry'},{...s,phase:'combat' as const}])expect(aapaCharacterMemoryLines(invalid)).toEqual([]);
  expect(aapaCharacterMemoryLines(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
  const rejected=resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.2'});
  expect(rejected.error).toBeTruthy();
  expect(aapaCharacterMemoryLines(rejected.state)).toEqual(aapaCharacterMemoryLines(s));
 });
 it('preserves save round trips, detached reads, choices and state',()=>{
  const scenes=[clinicMemory('care'),brokerMemory('gift.offer.1'),...Object.values(memorySnapshots('restore_independent')),...Object.values(memorySnapshots('isolate_cooperative'))];
  for(const s of scenes){
   const snapshot=structuredClone(s),choices=availableDirectorChoices(s),lines=aapaCharacterMemoryLines(s);
   expect(aapaCharacterMemoryLines(unwrap(wrap(s)).state!)).toEqual(lines);
   lines.push('fake');
   expect(aapaCharacterMemoryLines(s)).not.toContain('fake');
   expect(availableDirectorChoices(s)).toEqual(choices);
   expect(s).toEqual(snapshot);
  }
 });
});
