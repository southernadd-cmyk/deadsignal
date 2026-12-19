import {describe,it,expect} from 'vitest';
import {aapaFactionRelationships} from '../src/content/aapaFactionRelationships';
import {aapaJournalPages} from '../src/content/aapaJournal';
import {newGame,resolve} from '../src/engine/game';
import {availableDirectorChoices} from '../src/engine/storyDirector';
import type {GameState} from '../src/engine/types';
import {wrap,unwrap} from '../src/storage/save';
import {choose,step} from './fixtures/aapaResume';
import {brokerMemory,memorySnapshots} from './fixtures/aapaCharacterMemory';
import {earlierDecisionRoute} from './fixtures/aapaConsequences';
import {passengerAboard,patrolRetreated,patrolVictory} from './fixtures/aapaCrew';

const topic=(s:GameState,faction:string,key:string)=>aapaFactionRelationships(s).find(r=>r.faction===faction&&r.topic===key);
describe('STORY05d committed faction relationships',()=>{
 it('distinguishes service terms from ordinary trade, refusal and the four agreement outcomes',()=>{
  const open=brokerMemory('gift.offer.1');
  expect(topic(open,'broker','services')?.status).toContain('declined');
  expect(topic(open,'broker','assembly')?.status).toContain('outstanding');
  for(const [choice,word] of [['vault.gift.2','cancelled'],['vault.gift.3','disputed'],['vault.gift.4','pending review']] as const){
   const next=choose(open,choice);
   expect(topic(next,'broker','assembly')?.status).toContain(word);
   expect(topic(next,'broker','assembly')!.sequence!).toBeGreaterThan(topic(open,'broker','assembly')!.sequence!);
   expect(topic(next,'broker','services')).toEqual(topic(open,'broker','services'));
  }
  const fulfilled=choose(brokerMemory('gift.offer.1','vault.copy.1'),'vault.gift.1');
  expect(topic(fulfilled,'broker','assembly')?.status).toContain('fulfilled');
  expect(topic(brokerMemory('gift.offer.2'),'broker','assembly')?.status).toContain('Ordinary purchase');
  expect(topic(brokerMemory('gift.offer.3'),'broker','assembly')?.status).toContain('offer declined');
 });
 it('records civilian and archive review independently from the clinic and carrier commitments',()=>{
  const ind=memorySnapshots('restore_independent'),coop=memorySnapshots('isolate_cooperative');
  expect(topic(ind['finale.review'],'civilian','review')?.status).toContain('no oversight commitment');
  expect(topic(ind['finale.aid'],'civilian','review')?.status).toContain('accepted civilian oversight');
  expect(topic(ind['finale.aid'],'archive','review')?.status).toContain('accepted technical review');
  expect(topic(coop['finale.aid'],'mine','aid')?.status).toContain('Conditional carrier berth');
  expect(topic(coop['finale.decision'],'mine','aid')?.status).toContain('deliveries unconfirmed');
  expect(topic(coop['finale.decision'],'clinic','aid')?.status).toContain('Receiving schedule accepted');
  expect(topic(coop['finale.decision'],'civilian','review')).toBeUndefined();
 });
 it('distinguishes hearing, neutral passage and actual patrol outcomes',()=>{
  const audit=earlierDecisionRoute('installed').arrival,accounts=earlierDecisionRoute('held').arrival,neutral=earlierDecisionRoute('declined').arrival;
  expect(topic(audit,'patrol','hearing')?.status).toContain('audit shared');
  expect(topic(accounts,'patrol','hearing')?.status).toContain('Both accounts');
  expect(topic(neutral,'patrol','crossing')?.status).toContain('Neutral service lane');
  expect(topic(neutral,'patrol','hearing')).toBeUndefined();
  expect(topic(patrolRetreated(),'patrol','outcome')?.status).toContain('withdrew');
  expect(topic(patrolVictory(),'patrol','outcome')?.status).toContain('courier safety unverified');
 });
 it('does not confirm transfer until the real committed safe arrival',()=>{
  const aboard=passengerAboard(),pending=step(aboard,{type:'DIRECTOR_DEPART',choiceId:'ferryman.report.1'});
  const dock=step(pending,{type:'JUMP',to:'aapa:supply'});
  for(const s of [aboard,pending,dock])expect(topic(s,'courier','transfer')).toBeUndefined();
  expect(topic(step(dock,{type:'LEAVE'}),'courier','transfer')?.status).toContain('seven passengers confirmed');
 });
 it('requires committed records, handles contradictions, and ignores legacy faction counters',()=>{
  const initial=newGame({seed:42,difficulty:'story',mode:'aapa'});
  initial.factionStanding.authority=99;
  expect(aapaFactionRelationships(initial)).toEqual([]);
  expect(aapaFactionRelationships(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
  const open=brokerMemory('gift.offer.1'),closed=choose(open,'vault.gift.2');
  const missing=structuredClone(closed);missing.storyHistory.events=missing.storyHistory.events.filter(e=>e.detail!=='vault.gift.2');
  expect(topic(missing,'broker','assembly')?.status).toContain('outstanding');
  const missingFact=structuredClone(closed);missingFact.director!.facts=missingFact.director!.facts.filter(f=>f!=='gift.accepted');
  expect(topic(missingFact,'broker','assembly')).toBeUndefined();
  const conflict=structuredClone(open);
  conflict.director!.facts.push('gift.declined');
  conflict.director!.picks.push({scene:'gift.offer',choice:'gift.offer.3'});
  conflict.storyHistory.events.push({sequence:conflict.storyHistory.events.length+1,kind:'choice',subject:'gift.offer',detail:'gift.offer.3',turn:0,node:'aapa:supply'});
  expect(topic(conflict,'broker','assembly')?.status).toContain('Conflicting committed records');
  expect(topic(conflict,'broker','assembly')?.sequence).toBeNull();
  const rejected=resolve(open,{type:'DIRECTOR_CHOOSE',choiceId:'gift.offer.2'});
  expect(rejected.error).toBeTruthy();
  expect(aapaFactionRelationships(rejected.state)).toEqual(aapaFactionRelationships(open));
 });
 it('journal and structured records survive save round trips without mutation or choice changes',()=>{
  const states=[brokerMemory('gift.offer.1'),patrolRetreated(),...Object.values(memorySnapshots('isolate_cooperative'))];
  for(const s of states){
   const snapshot=structuredClone(s),choices=availableDirectorChoices(s);
   const records=aapaFactionRelationships(s),pages=aapaJournalPages(s,'relationships');
   const loaded=unwrap(wrap(s)).state!;
   expect(aapaFactionRelationships(loaded)).toEqual(records);
   expect(aapaJournalPages(loaded,'relationships')).toEqual(pages);
   if(records.length)records[0].status='fake';
   pages.pop();
   expect(aapaFactionRelationships(s).some(r=>r.status==='fake')).toBe(false);
   expect(availableDirectorChoices(s)).toEqual(choices);
   expect(s).toEqual(snapshot);
  }
 });
});
