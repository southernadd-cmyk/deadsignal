import {describe,it,expect} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import {freshDirector,directorChoose,availableDirectorChoices,directorEnding,directorBattleArrive} from '../src/engine/storyDirector';
import {AAPA_ROUTE} from '../src/content/aapaRoute';
import {aapaCombatHandoff,aapaCombatAftermath,AAPA_CHOICE_RESPONSES} from '../src/content/aapaDialogue';
import {wrap,unwrap,validateState} from '../src/storage/save';
const start=(scene:string,node='aapa:controller')=>{
 const s=newGame({seed:42,difficulty:'standard'});s.sectorId=AAPA_ROUTE.id;s.nodeId=node;s.visited=[node];s.stats.route=[node];s.director=freshDirector();s.director.cursor.node=scene;return s;
};
const choose=(s:ReturnType<typeof start>,id:string)=>{
 const r=directorChoose(s,id);expect(r.error).toBeNull();return r.state;
};
describe('STORY03a patrol combat handoff',()=>{
 it('requires actual committed first-round patrol and preserves save and combat state',()=>{
  const before=start('shores.contact','aapa:crossing');
  expect(aapaCombatHandoff(before)).toBeUndefined();
  const neutral=choose(before,'shores.contact.4');
  expect(aapaCombatHandoff(neutral)).toBeUndefined();
  const fight=choose(before,'shores.contact.3');
  const snapshot=wrap(fight);
  const line=AAPA_CHOICE_RESPONSES['shores.contact.3'].line;
  expect(aapaCombatHandoff(fight)).toBe(line);
  const loaded=unwrap(snapshot).state!;
  expect(aapaCombatHandoff(loaded)).toBe(line);
  expect(aapaCombatHandoff(fight)).toBe(line);
  expect(fight).toEqual(JSON.parse(snapshot).state);
  expect(fight.director!.facts).not.toContain('ferryman.transfer_confirmed');
  const later=structuredClone(fight);later.combat!.round=2;
  expect(aapaCombatHandoff(later)).toBeUndefined();
  const unrelated=structuredClone(fight);unrelated.director!.battle!.key='unrelated';
  expect(aapaCombatHandoff(unrelated)).toBeUndefined();
  const stale=structuredClone(fight);stale.director!.picks.push({scene:'shores.contact',choice:'shores.contact.4'});
  expect(aapaCombatHandoff(stale)).toBeUndefined();
  const legacy=structuredClone(fight);legacy.director=null;
  expect(aapaCombatHandoff(legacy)).toBeUndefined();
 });
});
describe('SG06D combat and resolution',()=>{
 it('binds a real patrol fight and ignores unrelated battle history',()=>{
  let s=start('shores.contact','aapa:crossing');
  s=choose(s,'shores.contact.3');
  expect(s.phase).toBe('combat');expect(s.combat?.enemy.defId).toBe('aapa_patrol');
  expect(availableDirectorChoices(s)).toEqual([]);
  expect(validateState(s)).toBeNull();
  const copy=unwrap(wrap(s)).state!;
  copy.combat=null;copy.phase='bridge';
  copy.storyHistory.events.push({sequence:copy.storyHistory.events.length+1,kind:'battle',subject:'different fight',detail:'victory',node:copy.nodeId,turn:copy.turn});
  directorBattleArrive(copy);expect(copy.director!.cursor.node).toBe('shores.combat');
  // Actual combat reducer, lethal weapon order against a weakened enemy.
  s.combat!.enemy.hull=1;s.combat!.enemy.shield=0;
  s=resolve(s,{type:'QUEUE',order:{kind:'fire',target:'hull'}}).state;
  const result=resolve(s,{type:'COMMIT'});
  expect(result.error).toBeNull();expect(result.state.director!.cursor.node).toBe('shores.victory');
  expect(result.state.director!.battle).toBeUndefined();
  expect(aapaCombatHandoff(result.state)).toBeUndefined();
  const report=result.state.director!.battleReport!;
  expect(report.detail).toBe('victory');
  expect(report.hull).toBe(result.state.ship.hull);
  expect(report.hullDamage).toBe(result.state.stats.hullLost-s.director!.battle!.hullLostBefore!);
  expect(report.lostCrewIds).toEqual([]);
  expect(aapaCombatAftermath(result.state).join(' ')).toContain('No crew deaths recorded');
  const reloaded=unwrap(wrap(result.state)).state!;
  expect(aapaCombatAftermath(reloaded)).toEqual(aapaCombatAftermath(result.state));
  reloaded.ship.hull=1;expect(aapaCombatAftermath(reloaded)).toEqual(aapaCombatAftermath(result.state));
  reloaded.director!.cursor.node='shores.exit';expect(aapaCombatAftermath(reloaded)).toEqual([]);
  expect(copy.director!.battleReport).toBeUndefined();
  const historical=structuredClone(result.state);delete historical.director!.battleReport;
  expect(unwrap(wrap(historical)).error).toBeNull();expect(aapaCombatAftermath(historical)).toEqual([]);
  const bad=structuredClone(result.state);bad.director!.battleReport!.sequence=999999;
  expect(aapaCombatAftermath(bad)).toEqual([]);
 });
 it('successful retreat reports the actual onward jump and does not award salvage',()=>{
  let s=choose(start('shores.contact','aapa:crossing'),'shores.contact.3');
  // Deterministic resolution fixture: a non-damaging enemy intent keeps the retreat safe.
  s.combat!.intent={...s.combat!.intent,kind:'recharge',name:'Recharge',amount:1};
  const queued=resolve(s,{type:'QUEUE',order:{kind:'retreat',to:'aapa:vault'}});
  expect(queued.error).toBeNull();expect(queued.state.director!.battleReport).toBeUndefined();
  const result=resolve(queued.state,{type:'COMMIT'});
  expect(result.error).toBeNull();
  expect(result.state.stats.retreats).toBe(s.stats.retreats+1);
  expect(result.state.stats.enemiesDefeated).toBe(s.stats.enemiesDefeated);
  expect(result.state.nodeId).toBe('aapa:vault');
  expect(result.state.director!.cursor.node).toBe('vault.arrival');
  expect(result.state.director!.battleReport?.detail).toBe('retreat');
  expect(aapaCombatAftermath(result.state).join(' ')).toContain('Wayfarer has withdrawn');
  expect(aapaCombatAftermath(unwrap(wrap(result.state)).state!)).toEqual(aapaCombatAftermath(result.state));
 });
 it('terminal patrol defeat reports loss without advancing the campaign',()=>{
  const s=choose(start('shores.contact','aapa:crossing'),'shores.contact.3');
  for(const c of s.crew){c.status='down';c.hp=0;}
  const result=resolve(s,{type:'COMMIT'});
  expect(result.error).toBeNull();
  expect(result.state.result?.outcome).toBe('defeat');
  expect(result.state.director!.cursor.node).toBe('shores.combat');
  expect(result.state.director!.battleReport?.detail).toMatch(/^defeat:/);
  expect(aapaCombatAftermath(result.state).join(' ')).toContain('expedition loss');
  expect(resolve(result.state,{type:'DIRECTOR_CHOOSE',choiceId:'shores.victory.1'}).error).not.toBeNull();
 });
 it('isolation is free and frozen across save reload',()=>{
  let s=start('finale.decision');const inv={...s.inventory};
  s=choose(s,'finale.decision.2');
  expect(directorEnding(s.director!)).toBe('isolate_solitary');
  s=choose(s,'return.report.3');s=choose(s,'return.personal.1');
  expect(s.inventory).toEqual(inv);expect(s.phase).toBe('ended');
  expect(unwrap(wrap(s)).state?.director?.cursor.node).toBe('return.isolate_solitary');
 });
 it('requires passed test and rechecks bridge integrity',()=>{
  let s=start('finale.approach');s.director!.facts.push('evidence.isolation_report');
  s=choose(s,'finale.approach.1');s=choose(s,'finale.review.2');s=choose(s,'finale.aid.2');
  s.ship.systems.bridge.integrity=1;s=choose(s,'finale.decision.1');
  expect(s.director!.consoleTest).toBe('failed');
  expect(directorChoose(s,'finale.test.1').error).not.toBeNull();
  s=choose(s,'finale.test.2');expect(directorEnding(s.director!)).toBe('isolate_solitary');
 });
 it('commits restoration and independent review only after explicit choices',()=>{
  let s=start('finale.approach');s.director!.facts.push('evidence.isolation_report','evidence.audit_comparison','contact.voss');
  s=choose(s,'finale.approach.1');s=choose(s,'finale.review.1');s=choose(s,'finale.aid.2');
  s=choose(s,'finale.decision.1');expect(s.director!.resolution).toBeUndefined();
  s=choose(s,'finale.test.1');expect(s.director!.resolution?.links).toBe(1);
  expect(directorEnding(s.director!)).toBe('restore_independent');
 });
 it('shutdown cancel has no effect and confirmed shutdown has no hull cost',()=>{
  let s=start('finale.decision');s.director!.facts.push('evidence.isolation_report','console.acknowledged');
  const hull=s.ship.hull;s=choose(s,'finale.decision.3');s=choose(s,'finale.shutdown.2');
  expect(s.director!.resolution).toBeUndefined();
  s=choose(s,'finale.decision.3');s=choose(s,'finale.shutdown.1');
  expect(s.ship.hull).toBe(hull);expect(directorEnding(s.director!)).toBe('disable');
 });
 it('aid offer is not a delivery; only explicit commitments change isolation variant',()=>{
  let s=start('finale.aid');s.director!.facts.push('contact.mine_aid_offer','lotus.care_provided');
  s=choose(s,'finale.aid.1');s=choose(s,'finale.decision.2');
  expect(directorEnding(s.director!)).toBe('isolate_cooperative');
 });
});
