import {describe,expect,it} from 'vitest';
import {readFileSync,writeFileSync} from 'node:fs';
import {directorFactDependencies,directorEvidenceFactIds,directorImplementedChoiceIds} from '../src/engine/storyDirector';
import type {DirectorState,PatrolBattleReport} from '../src/engine/storyDirector';
import type {GameState} from '../src/engine/types';
import type {EpisodeCursor} from '../src/engine/episodeGraph';
import type {NarrativeEvent,NarrativeState} from '../src/engine/storyHistory';
import type {Opportunity,StoryDispatch} from '../src/engine/storyDispatch';
import {factionRelationshipFactIds} from '../src/content/aapaFactionRelationships';
import {characterMemoryFactIds} from '../src/content/aapaCharacterMemory';
import {earlierDecisionFactIds} from '../src/content/aapaConsequences';
import {JOURNAL_EVIDENCE} from '../src/content/aapaJournal';
import {newGame,resolve} from '../src/engine/game';
import {passengerAboard,patrolRetreated} from './fixtures/aapaCrew';
import {step} from './fixtures/aapaResume';
import {wrap,unwrap} from '../src/storage/save';
import {endingIds,endingPending} from './fixtures/aapaEnding';

type Fact = ReturnType<typeof directorFactDependencies>[number]&{
 engineReaders:string[];validationReaders:string[];presentationReaders:string[];
 classification:'gameplay-dependency'|'presentation-only'|'record-only';
};
const baseline:{scope:string;facts:Fact[]}=JSON.parse(readFileSync(new URL('../docs/aapa/story-state-baseline.json',import.meta.url),'utf8'));

// Exhaustive at the typed boundary: additions/removals must be reviewed rather
// than silently falling out of the persisted-state inventory.
const root={
 schemaVersion:'save migration',seed:'world generation',rngState:'deterministic mechanics',runId:'save identity',
 difficulty:'mechanics',tutorial:'tutorial context',phase:'safe-stop eligibility',turn:'history time',
 sectorId:'route context',nodeId:'location',visited:'route and time',ship:'capability and damage',
 crew:'skills, status and identity',inventory:'resource prerequisites',debt:'economic constraints',
 equipment:'capability prerequisites',towUsed:'rescue constraint',factionStanding:'generic standing predicate',
 clues:'generic clue predicate',encounter:'pending local choices',combat:'pending combat',
 log:'player record',result:'run conclusion',stats:'route and performance',claimed:'reward idempotence',
 recruitsTaken:'recruit idempotence',storyFlags:'legacy flags and predicate',campaign:'legacy campaign cursor',
 stories:'legacy side story picks',trust:'legacy crew pair trust',joinedAt:'crew tenure',
 voice:'voice repetition state',narrative:'legacy played lines',storyHistory:'committed events',
 storyDispatch:'deferred opportunities',director:'AAPA narrative state'
} satisfies Record<keyof GameState,string>;
const director={version:'shape version',cursor:'episode and optional return',facts:'durable flags',
 picks:'ordered committed choices',passengers:'custody and transfer',battle:'pending patrol binding',
 battleReport:'committed patrol outcome',resolution:'frozen ending',consoleTest:'test result',
 pendingTravel:'authorised but not yet committed arrival'} satisfies Record<keyof DirectorState,string>;
const cursor={node:'current scene',resume:'optional return',completed:'completed episodes'} satisfies Record<keyof EpisodeCursor,string>;
const history={version:'shape version',origin:'new or migrated',events:'ordered committed events'} satisfies Record<keyof NarrativeState,string>;
const event={sequence:'identity',kind:'event family',subject:'subject id',detail:'committed outcome',turn:'post-action turn',node:'post-action location'} satisfies Record<keyof NarrativeEvent,string>;
const dispatch={version:'shape version',cursor:'processed history',opportunities:'deferred records'} satisfies Record<keyof StoryDispatch,string>;
const opportunity={sourceSequence:'source event',kind:'opportunity family',dueJump:'eligibility time',status:'lifecycle'} satisfies Record<keyof Opportunity,string>;
const report={key:'encounter binding',sequence:'history binding',detail:'outcome',hull:'resolution hull',hullMax:'resolution maximum',hullDamage:'optional damage delta',lostCrewIds:'casualties'} satisfies Record<keyof PatrolBattleReport,string>;
const passengers={count:'manifest count',status:'custody'} satisfies Record<keyof NonNullable<DirectorState['passengers']>,string>;
const battle={key:'encounter binding',afterSequence:'history watermark',hullLostBefore:'optional damage baseline'} satisfies Record<keyof NonNullable<DirectorState['battle']>,string>;
const resolution={mode:'decision',links:'operational links',oversight:'review commitment',aid:'aid commitment'} satisfies Record<keyof NonNullable<DirectorState['resolution']>,string>;
const travel={choice:'departure choice',afterSequence:'history watermark'} satisfies Record<keyof NonNullable<DirectorState['pendingTravel']>,string>;
const pick={scene:'source scene',choice:'choice id',session:'withdrawn clinical session',recordingId:'archived crew recording owner',resumeTo:'optional return'} satisfies Record<keyof DirectorState['picks'][number],string>;
const stats={jumps:'travel count',fuelUsed:'fuel use',suppliesUsed:'supply use',scrapEarned:'income',enemiesDefeated:'victories',retreats:'withdrawals',hullLost:'damage',route:'travel record'} satisfies Record<keyof GameState['stats'],string>;
const fields={root,director,cursor,history,event,dispatch,opportunity,report,passengers,battle,resolution,travel,pick,stats};

describe('STORY05a persistent state inventory',()=>{
 it('keeps the fact registry and declarative prerequisites aligned with the reviewed baseline',()=>{
  const actual=directorFactDependencies();
  const counts=Object.fromEntries(['gameplay-dependency','presentation-only','record-only'].map(c=>[c,baseline.facts.filter(f=>f.classification===c).length]));
  if(process.env.STORY_STATE_REPORT)writeFileSync(process.env.STORY_STATE_REPORT,JSON.stringify({scope:baseline.scope,counts,facts:baseline.facts,actual,fields},null,2));
  expect(actual).toEqual(baseline.facts.map(({id,producers,choiceGuards})=>({id,producers,choiceGuards})));
  expect(new Set(actual.map(f=>f.id)).size).toBe(actual.length);
  const choices=directorImplementedChoiceIds();
  for(const f of baseline.facts){
   expect(f.producers.length,f.id).toBeGreaterThan(0);
   for(const p of f.producers){
    if(p.startsWith('choice:')||(p.startsWith('arrival:')&&p!=='arrival:passenger-transfer'))expect(choices,p).toContain(p.split(':')[1]);
   }
   for(const g of f.choiceGuards)expect(choices,g).toContain(g.split(':')[1]);
   expect(f.classification,f.id).toBe(f.engineReaders.length||f.choiceGuards.length?'gameplay-dependency':f.presentationReaders.length?'presentation-only':'record-only');
  }
  const evidence=baseline.facts.filter(f=>f.presentationReaders.includes('journal evidence')).map(f=>f.id).sort();
  expect(evidence).toEqual(directorEvidenceFactIds());
  expect(evidence).toEqual(Object.keys(JOURNAL_EVIDENCE).sort());
  expect(baseline.facts.filter(f=>f.presentationReaders.includes('earlier decision transmission')).map(f=>f.id).sort()).toEqual(earlierDecisionFactIds());
  expect(baseline.facts.filter(f=>f.presentationReaders.includes('character memory transmission')).map(f=>f.id).sort()).toEqual(characterMemoryFactIds());
  expect(baseline.facts.filter(f=>f.presentationReaders.includes('faction relationship ledger')).map(f=>f.id).sort()).toEqual(factionRelationshipFactIds());
 });
 it('returns a detached inventory and classifies every new-game root field',()=>{
  const actual=directorFactDependencies();
  actual[0].producers.push('fake');actual.pop();
  expect(directorFactDependencies()).toEqual(baseline.facts.map(({id,producers,choiceGuards})=>({id,producers,choiceGuards})));
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  expect(Object.keys(s).sort()).toEqual(Object.keys(root).sort());
  expect(s.director?.facts).toEqual([]);
  expect(s.storyHistory.events).toEqual([]);
  expect(s.storyDispatch.opportunities).toEqual([]);
  const rejected=resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'unknown-audit-choice'});
  expect(rejected.error).toBeTruthy();
  expect(s.director?.facts).toEqual([]);
  expect(s.storyHistory.events).toEqual([]);
 });
 it('attributes arrival and battle flags to committed outcomes rather than authorisation',()=>{
  const aboard=passengerAboard();
  const pending=step(aboard,{type:'DIRECTOR_DEPART',choiceId:'ferryman.report.1'});
  const dock=step(pending,{type:'JUMP',to:'aapa:supply'});
  expect(pending.director!.facts).toEqual(aboard.director!.facts);
  expect(dock.director!.facts).toEqual(aboard.director!.facts);
  const transferred=step(dock,{type:'LEAVE'});
  expect(transferred.director!.facts.filter(f=>!aboard.director!.facts.includes(f)).sort()).toEqual(['ferryman.completed','ferryman.transfer_confirmed']);
  expect(unwrap(wrap(transferred)).state!.director!.facts).toEqual(transferred.director!.facts);
  const retreat=patrolRetreated();
  expect(retreat.director!.facts).toContain('shores.neutral');
  expect(retreat.director!.battleReport?.detail).toBe('retreat');
  expect(unwrap(wrap(retreat)).state!.director!.facts).toEqual(retreat.director!.facts);
 });
 for(const ending of endingIds)it('retains and attributes committed facts through the '+ending+' route and save round trips',()=>{
  let transitions=0;
  endingPending(ending,(before,action,after)=>{
   const old=before.director!,next=after.director!;
   const sources:string[]=[];
   if(action.type==='DIRECTOR_CHOOSE')sources.push('choice:'+action.choiceId);
   if(old.pendingTravel&&!next.pendingTravel)sources.push('arrival:'+old.pendingTravel.choice);
   if(old.passengers?.status==='aboard'&&next.passengers?.status==='transferred')sources.push('arrival:passenger-transfer');
   if(old.battle&&!next.battle&&next.picks.slice(old.picks.length).some(p=>p.choice==='shores.retreat.1'))sources.push('battle:retreat');
   const expected=[...new Set([...old.facts,...baseline.facts.filter(f=>f.producers.some(p=>sources.includes(p))).map(f=>f.id)])].sort();
   expect(next.facts,JSON.stringify(action)).toEqual(expected);
   expect(next.picks.slice(0,old.picks.length)).toEqual(old.picks);
   expect(after.storyHistory.events.slice(0,before.storyHistory.events.length)).toEqual(before.storyHistory.events);
   transitions++;
  });
  expect(transitions).toBeGreaterThan(20);
 });
});
