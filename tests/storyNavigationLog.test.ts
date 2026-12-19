import {describe,it,expect} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import {aapaCourseStatus,aapaTravelLog} from '../src/content/aapaNavigation';
import {AAPA_ROUTE,STORY_TRAVEL_LEGS} from '../src/content/aapaRoute';
import {wrap,unwrap} from '../src/storage/save';
import {choose,step,suspendedAt} from './fixtures/aapaResume';
import {endingPending} from './fixtures/aapaEnding';

const arrivals=(s:ReturnType<typeof newGame>)=>aapaTravelLog(s).filter(line=>line.startsWith('Arrival, expedition turn'));
describe('STORY04b actual route and travel history',()=>{
 it('does not confuse geography, authorisation and actual arrival',()=>{
  const start=newGame({seed:42,difficulty:'story',mode:'aapa'});
  expect(aapaCourseStatus(start)).toContain('not authorised');
  expect(arrivals(start)).toEqual([]);
  const ready=choose(start,'call.berth.3');
  expect(aapaCourseStatus(ready)).toContain('Authorise departure');
  const rejected=resolve(ready,{type:'JUMP',to:'aapa:courier'});
  expect(rejected.error).not.toBeNull();expect(rejected.state).toBe(ready);
  expect(arrivals(ready)).toEqual([]);
  const pending=step(ready,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
  expect(aapaCourseStatus(pending)).toContain('Course authorised: First gateway approach');
  expect(aapaCourseStatus(pending)).toContain('Awaiting jump order');
  expect(arrivals(pending)).toEqual([]);
  expect(pending.inventory).toEqual(ready.inventory);
  const wrong=resolve(pending,{type:'JUMP',to:'aapa:supply'});
  expect(wrong.error).not.toBeNull();expect(wrong.state).toBe(pending);
  const reached=step(pending,{type:'JUMP',to:'aapa:courier'});
  expect(arrivals(reached)).toHaveLength(1);
  expect(arrivals(reached)[0]).toContain('First gateway approach');
  expect(aapaCourseStatus(reached)).not.toContain('Course authorised');
  expect(aapaTravelLog(reached).join(' ')).not.toContain('Offline controller archive');
  const snapshot=structuredClone(reached);
  aapaTravelLog(reached).pop();expect(reached).toEqual(snapshot);
  expect(aapaTravelLog(unwrap(wrap(reached)).state!)).toEqual(aapaTravelLog(reached));
 });
 it('records physical dock arrival once but distinguishes the pending mission safe stop',()=>{
  let s=choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3');
  s=step(s,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
  s=step(s,{type:'JUMP',to:'aapa:courier'});s=choose(s,'ferryman.contact.4');
  s=step(s,{type:'DIRECTOR_DEPART',choiceId:'ferryman.report.1'});
  const dock=step(s,{type:'JUMP',to:'aapa:supply'});
  expect(dock.phase).toBe('encounter');expect(dock.director?.pendingTravel).toBeDefined();
  expect(aapaCourseStatus(dock)).toContain('Mission arrival awaits a safe stop');
  expect(arrivals(dock)).toHaveLength(2);
  const left=step(unwrap(wrap(dock)).state!,{type:'LEAVE'});
  expect(left.director?.pendingTravel).toBeUndefined();
  expect(arrivals(left)).toEqual(arrivals(dock));
  expect(aapaCourseStatus(left)).not.toContain('awaits a safe stop');
  expect(left.stats.jumps).toBe(dock.stats.jumps);
 });
 it('keeps exactly the seven ordered actual arrivals and never reconstructs migrated history',()=>{
  const s=endingPending('isolate_solitary');
  const actual=s.storyHistory.events.filter(e=>e.kind==='travel'&&e.detail===AAPA_ROUTE.id);
  expect(actual.map(e=>e.subject)).toEqual(STORY_TRAVEL_LEGS.map(l=>l.to));
  expect(arrivals(s)).toEqual(actual.map(e=>{
   const n=AAPA_ROUTE.nodes[e.subject];return 'Arrival, expedition turn '+e.turn+': '+n.name+'. Location context: '+n.scan;
  }));
  expect(aapaCourseStatus(s)).toBe('No onward jump route from this location.');
  const migrated=structuredClone(s);migrated.storyHistory.origin='migrated';migrated.storyHistory.events=[];
  expect(arrivals(migrated)).toEqual([]);
  expect(aapaTravelLog(migrated).join(' ')).toContain('Older travel records may be unavailable');
  expect(aapaTravelLog(migrated)[0]).toContain('Third gateway controller');
 });
 it('records the actual retreat jump without declaring victory or courier rescue',()=>{
  let s=suspendedAt('other.exit');
  s=step(s,{type:'DIRECTOR_DEPART',choiceId:'other.exit.1'});
  s=step(s,{type:'JUMP',to:'aapa:crossing'});
  s=choose(s,'shores.contact.3');
  // Deterministic, non-damaging enemy intent; normal reducer resolves retreat.
  s.combat!.intent={...s.combat!.intent,kind:'recharge',name:'Recharge',amount:1};
  s=step(s,{type:'QUEUE',order:{kind:'retreat',to:'aapa:vault'}});
  const retreat=step(s,{type:'COMMIT'});
  expect(retreat.nodeId).toBe('aapa:vault');
  expect(retreat.director?.battleReport?.detail).toBe('retreat');
  expect(arrivals(retreat).filter(l=>l.includes('Sealed Vault'))).toHaveLength(1);
  expect(aapaTravelLog(retreat).join(' ')).not.toMatch(/victory|rescued|destroyed/i);
 });
 it('distinguishes optional hold and excludes legacy or terminal log views',()=>{
  const s=step(suspendedAt('golden.depart'),{type:'DIRECTOR_OPTIONAL',episodeId:'04'});
  expect(aapaCourseStatus(s)).toContain('optional encounter is active');
  expect(aapaTravelLog(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
  expect(aapaTravelLog({...s,phase:'ended'})).toEqual([]);
  expect(aapaTravelLog({...s,phase:'combat'})).toEqual([]);
 });
});
