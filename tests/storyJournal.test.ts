import {describe,it,expect} from 'vitest';
import {newGame,resolve,actionProblem} from '../src/engine/game';
import {aapaJournalAvailable,aapaJournalPages,journalEventText,JOURNAL_EVIDENCE} from '../src/content/aapaJournal';
import {directorEvidenceFactIds} from '../src/engine/storyDirector';
import {AAPA_ROUTE} from '../src/content/aapaRoute';
import {wrap,unwrap} from '../src/storage/save';
import {choose,step,suspendedAt} from './fixtures/aapaResume';
import {endingPending} from './fixtures/aapaEnding';
import {brokerGift,tradedAtDock} from './fixtures/aapaTrading';
import {crewAtDock,passengerAboard,patrolRetreated} from './fixtures/aapaCrew';
import {engineeringRepaired} from './fixtures/aapaEngineering';

describe('STORY04g persistent expedition journal',()=>{
 it('maps every retained adapter evidence/provenance/custody fact to player-readable source text',()=>{
  expect(Object.keys(JOURNAL_EVIDENCE).sort()).toEqual(directorEvidenceFactIds());
  const s=endingPending('restore_independent');
  const lines=aapaJournalPages(s,'evidence');
  for(const [fact,text] of Object.entries(JOURNAL_EVIDENCE))expect(lines.includes(text)).toBe(s.director!.facts.includes(fact));
  expect(lines.join(' ')).toContain('one tested link restored; two remain isolated');
  const ended=choose(s,'return.personal.1');
  expect(aapaJournalAvailable(ended)).toBe(true);
  expect(aapaJournalPages(ended,'evidence').join(' ')).toContain(ended.result!.text);
  expect(aapaJournalPages(ended,'timeline').at(-1)).toContain('Expedition report complete.');
  const snapshot=structuredClone(ended);
  for(const section of ['timeline','evidence','ship-log'] as const){
   const actual=aapaJournalPages(ended,section);
   expect(aapaJournalPages(unwrap(wrap(ended)).state!,section)).toEqual(actual);
   aapaJournalPages(ended,section).pop();
  }
  expect(ended).toEqual(snapshot);
 });
 it('orders actual events once and distinguishes recorded results from planned travel',()=>{
  const initial=newGame({seed:42,difficulty:'story',mode:'aapa'});
  const before=structuredClone(initial);
  expect(actionProblem(initial,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.2'})).toBeNull();
  expect(initial).toEqual(before);
  expect(aapaJournalPages(initial,'timeline')).toContain('No committed history entries recorded yet.');
  const selected=choose(initial,'call.berth.2');
  expect(aapaJournalPages(selected,'timeline').at(-1)).toContain('Voss: There are seven passengers');
  expect(aapaJournalPages(selected,'evidence')).toContain(JOURNAL_EVIDENCE['evidence.convoy_manifest']);
  expect(aapaJournalPages(selected,'evidence')).not.toContain(JOURNAL_EVIDENCE['evidence.dispatch_receipt']);
  const authorised=step(selected,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
  expect(aapaJournalPages(authorised,'timeline')).toEqual(aapaJournalPages(selected,'timeline'));
  expect(aapaJournalPages(authorised,'evidence').join(' ')).toContain('Jump not yet made.');
  const arrived=step(authorised,{type:'JUMP',to:'aapa:courier'});
  expect(aapaJournalPages(arrived,'timeline').filter(l=>l.includes('Arrival recorded'))).toHaveLength(1);
  expect(resolve(arrived,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.2'}).state).toBe(arrived);
  const terminal=endingPending('restore_independent'),events=terminal.storyHistory.events;
  expect(aapaJournalPages(terminal,'timeline').slice(1)).toEqual(events.map(e=>'Turn '+e.turn+', recorded at '+AAPA_ROUTE.nodes[e.node].name+': '+journalEventText(terminal,e)));
  expect(aapaJournalPages(terminal,'timeline').filter(l=>l.includes('Arrival recorded'))).toHaveLength(7);
  expect(aapaJournalPages(terminal,'ship-log').slice(1)).toEqual(terminal.log.map(e=>'Turn '+e.turn+': '+e.text));
 });
 it('retains actual combat, engineering, trading, recruitment and passenger/contract status',()=>{
  const traded=tradedAtDock(),receipts=aapaJournalPages(traded,'timeline').join(' ');
  expect(receipts).toContain('Paid repair: 2 hull points.');
  expect(receipts).toContain('Sold one spare part.');
  expect(aapaJournalPages(crewAtDock(),'timeline').join(' ')).toContain('Sana Mori joined the crew.');
  expect(aapaJournalPages(engineeringRepaired(),'timeline').join(' ')).toContain('Repair used 1 spare part.');
  const retreat=patrolRetreated(),timeline=aapaJournalPages(retreat,'timeline');
  expect(timeline.filter(l=>l.includes('Wayfarer withdrew. Custody dispute remains unresolved.'))).toHaveLength(1);
  expect(timeline.filter(l=>l.includes('Arrival recorded at Sealed Vault'))).toHaveLength(1);
  expect(timeline.join(' ')).not.toContain('Patrol destroyed.');
  const aboard=passengerAboard(),pending=step(aboard,{type:'DIRECTOR_DEPART',choiceId:'ferryman.report.1'});
  const dock=step(pending,{type:'JUMP',to:'aapa:supply'});
  expect(aapaJournalPages(dock,'evidence')).toContain('Seven passengers aboard in the emergency berth.');
  expect(aapaJournalPages(dock,'evidence')).toContain('Physical arrival recorded; mission arrival awaits a safe stop.');
  expect(aapaJournalPages(step(dock,{type:'LEAVE'}),'evidence')).toContain('Transfer of all seven passengers confirmed.');
  expect(aapaJournalPages(brokerGift('gift.offer.1'),'evidence')).toContain('Technical-data agreement remains outstanding.');
  expect(aapaJournalPages(brokerGift('gift.offer.2'),'evidence')).toContain('Ordinary spare-parts purchase; no technical-data agreement.');
  expect(aapaJournalPages(brokerGift('gift.offer.3'),'evidence').join(' ')).not.toContain('agreement remains outstanding');
 });
 it('does not manufacture earlier history or expose unknown raw adapter details',()=>{
  const old=suspendedAt('golden.depart');
  old.storyHistory.origin='migrated';old.storyHistory.events=[];
  const timeline=aapaJournalPages(old,'timeline');
  expect(timeline).toContain('No committed history entries recorded yet.');
  expect(timeline.at(-1)).toContain('original timing is unavailable');
  expect(timeline.join(' ')).not.toContain('Arrival recorded');
  const sample=tradedAtDock().storyHistory.events.find(e=>e.kind==='trade')!;
  expect(journalEventText(old,{...sample,detail:'unknown internal detail'})).toBe('Trade recorded; receipt details unavailable.');
  expect(aapaJournalPages(newGame({seed:42,difficulty:'story',mode:'slice'}),'timeline')).toEqual([]);
  expect(aapaJournalPages({...old,phase:'combat'},'timeline')).toEqual([]);
 });
});
