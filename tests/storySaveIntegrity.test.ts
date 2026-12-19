import {describe,it,expect} from 'vitest';
import {newGame} from '../src/engine/game';
import {SCHEMA_VERSION,type GameState} from '../src/engine/types';
import {dispatchNarrative} from '../src/engine/storyDispatch';
import {SaveStore,validateState,wrap,unwrap} from '../src/storage/save';
import {endingIds,endingPending} from './fixtures/aapaEnding';
import {choose,step,suspendedAt} from './fixtures/aapaResume';
import {passengerAboard,patrolVictory,patrolRetreated} from './fixtures/aapaCrew';

const fresh=()=>newGame({seed:42,difficulty:'story',mode:'aapa'});
const old=()=>newGame({seed:42,difficulty:'story'});
function valid(s:GameState){
 expect(validateState(s)).toBeNull();
 expect(unwrap(wrap(s)).state).toEqual(s);
}
function invalid(s:GameState,reason:string){
 const snapshot=structuredClone(s);
 expect(validateState(s)).toContain(reason);
 expect(unwrap(wrap(s)).state).toBeNull();
 expect(s).toEqual(snapshot);
}
class MemoryStorage implements Storage {
 private data=new Map<string,string>();
 get length(){return this.data.size;}
 clear(){this.data.clear();}
 key(index:number){return [...this.data.keys()][index]??null;}
 getItem(key:string){return this.data.get(key)??null;}
 removeItem(key:string){this.data.delete(key);}
 setItem(key:string,value:string){this.data.set(key,value);}
}
describe('STORY05g persistent narrative save integrity',()=>{
 it.each(endingIds)('round trips the full playable route and committed ending %s',ending=>{
  let transitions=0;
  const pending=endingPending(ending,()=>{transitions++;});
  expect(transitions).toBeGreaterThan(20);
  valid(pending);
  const finished=choose(pending,'return.personal.1');
  expect(finished.result?.outcome).toBe('victory');
  valid(finished);
 });
 it('rejects orphaned facts and dated choices without picks, but allows undated legacy picks',()=>{
  const s=choose(fresh(),'call.berth.2');
  valid(s);
  const orphan=structuredClone(s);orphan.director!.facts.push('gift.accepted');
  invalid(orphan,'fact lacks committed producer');
  const dated=endingPending('isolate_solitary');
  dated.director!.picks=dated.director!.picks.filter(p=>p.choice!=='finale.review.2');
  invalid(dated,'history choice lacks committed pick');
  s.storyHistory.events=[];s.storyHistory.origin='migrated';
  s.storyDispatch.cursor=0;s.storyDispatch.opportunities=[];
  valid(s);
 });
 it('checks the rescue manifest and requires a new travel record before committing arrival',()=>{
  const aboard=passengerAboard();valid(aboard);
  const missing=structuredClone(aboard);delete missing.director!.passengers;
  invalid(missing,'manifest inconsistent');
  const pending=step(aboard,{type:'DIRECTOR_DEPART',choiceId:'ferryman.report.1'});valid(pending);
  const dock=step(pending,{type:'JUMP',to:'aapa:supply'});valid(dock);
  expect(dock.director!.pendingTravel).toBeDefined();
  const stale=structuredClone(dock);stale.director!.pendingTravel!.afterSequence=stale.storyHistory.events.length;
  invalid(stale,'Pending arrival lacks new travel record');
  const transferred=step(dock,{type:'LEAVE'});valid(transferred);
  expect(transferred.director!.passengers?.status).toBe('transferred');
  const lost=structuredClone(transferred);lost.director!.facts=lost.director!.facts.filter(f=>f!=='ferryman.transfer_confirmed');
  invalid(lost,'transfer lacks fact');
 });
 it('checks active patrol binding while accepting a missing historical damage baseline',()=>{
  let s=suspendedAt('other.exit');
  if(s.crew.find(c=>c.id==='nia')!.fatigue>0)s=step(s,{type:'REST',crewId:'nia'});
  s=step(step(s,{type:'DIRECTOR_DEPART',choiceId:'other.exit.1'}),{type:'JUMP',to:'aapa:crossing'});
  const fight=choose(s,'shores.contact.3');valid(fight);
  const mismatch=structuredClone(fight);mismatch.director!.battle!.key='unrelated';
  invalid(mismatch,'Patrol binding does not match');
  const missing=structuredClone(fight);delete missing.director!.battle;
  invalid(missing,'Active patrol lacks');
  delete fight.director!.battle!.hullLostBefore;valid(fight);
 });
 it.each([patrolVictory,patrolRetreated])('binds a patrol report to its actual outcome and casualties (%#)',fixture=>{
  const s=fixture();valid(s);
  expect(s.director!.battleReport).toBeDefined();
  const bad=structuredClone(s);bad.director!.battleReport!.sequence=1;
  invalid(bad,'Patrol report does not match');
  const casualty=structuredClone(s);casualty.director!.battleReport!.lostCrewIds=['mara'];
  invalid(casualty,'casualty lacks recorded death');
  delete s.director!.battleReport!.hullDamage;valid(s);
  delete s.director!.battleReport;valid(s);
 });
 it('checks the frozen resolution and requires a successful test for restoration',()=>{
  const s=endingPending('restore_independent');
  const failed=structuredClone(s);failed.director!.consoleTest='failed';
  invalid(failed,'Restoration lacks passed console test');
  const revision=structuredClone(s);revision.director!.resolution!.oversight=false;
  invalid(revision,'Resolution commitments inconsistent');
  const lost=structuredClone(s);delete lost.director!.resolution;
  invalid(lost,'Resolution state inconsistent');
  const finished=choose(s,'return.personal.1');valid(finished);
  finished.phase='bridge';finished.result=null;
  invalid(finished,'Terminal story lacks');
 });
 it('migrates schemas 13–15 without inventing history or replaying previous opportunities',()=>{
  const legacy=old();legacy.schemaVersion=13;
  for(const field of ['director','storyDispatch','storyHistory'])Reflect.deleteProperty(legacy,field);
  const migrated=unwrap(wrap(legacy)).state!;
  expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
  expect(migrated.storyHistory.origin).toBe('migrated');
  expect(migrated.storyHistory.events).toEqual([]);
  expect(migrated.storyDispatch.opportunities).toEqual([]);
  expect(migrated.director).toBeNull();valid(migrated);
  const history=old();history.storyHistory.events.push({sequence:1,kind:'trade',subject:'parts',detail:'buy:1',turn:history.turn,node:history.nodeId});
  const schema14=structuredClone(history);schema14.schemaVersion=14;
  Reflect.deleteProperty(schema14,'storyDispatch');Reflect.deleteProperty(schema14,'director');
  const recorded=unwrap(wrap(schema14)).state!;
  expect(recorded.storyHistory.events).toEqual(history.storyHistory.events);
  expect(recorded.storyDispatch.cursor).toBe(1);
  dispatchNarrative(recorded);expect(recorded.storyDispatch.opportunities).toEqual([]);valid(recorded);
  dispatchNarrative(history);
  expect(history.storyDispatch.opportunities).toHaveLength(1);
  history.schemaVersion=15;Reflect.deleteProperty(history,'director');
  const queued=unwrap(wrap(history)).state!;
  expect(queued.storyDispatch).toEqual(history.storyDispatch);
  expect(queued.director).toBeNull();valid(queued);
 });
 it.each([0,-1,1.5,SCHEMA_VERSION+1])('rejects invalid or future schema version %s',version=>{
  const s=fresh();s.schemaVersion=version;
  expect(validateState(s)).not.toBeNull();expect(unwrap(wrap(s)).state).toBeNull();
 });
 it('preserves the last good save, exposes corrupt current data and reports failed imports',()=>{
  const storage=new MemoryStorage(),store=new SaveStore(storage),initial=fresh(),next=choose(initial,'call.berth.2');
  expect(store.save('expedition',initial)).toBe(true);
  expect(store.save('expedition',next)).toBe(true);
  const damaged=structuredClone(next);damaged.director!.facts.push('gift.accepted');
  const raw=wrap(damaged);
  expect(store.save('expedition',damaged)).toBe(false);
  expect(store.importRaw('expedition',raw)).not.toBeNull();
  expect(store.load('expedition').state).toEqual(next);
  storage.setItem('deadsignal.save.expedition.current',raw);
  expect(store.load('expedition').corrupt?.raw).toBe(raw);
  expect(store.loadBackup('expedition')).toEqual(initial);
  expect(store.restoreBackup('expedition')).toEqual(initial);
  expect(store.load('expedition').state).toEqual(initial);
  expect(new SaveStore(undefined).importRaw('expedition',wrap(next))).not.toBeNull();
  expect(store.importRaw('expedition',wrap(next))).toBeNull();
  expect(store.load('expedition').state).toEqual(next);
 });
});
