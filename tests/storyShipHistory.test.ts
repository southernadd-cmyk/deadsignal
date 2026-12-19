import {describe,it,expect} from 'vitest';
import {aapaShipHistorySummary,aapaShipHistoryLines} from '../src/content/aapaShipHistory';
import {newGame,resolve} from '../src/engine/game';
import {availableDirectorChoices} from '../src/engine/storyDirector';
import {recordNarrativeTransition} from '../src/engine/storyHistory';
import {wrap,unwrap} from '../src/storage/save';
import {engineeringDamage,engineeringRepaired,engineeringUpgraded} from './fixtures/aapaEngineering';
import {shipHistoryRoute} from './fixtures/aapaShipHistory';

describe('STORY05e persistent ship history in later episodes',()=>{
 it('remembers actual damage, net recovery, repair parts and hazard clearance after travelling onward',()=>{
  const damaged=aapaShipHistorySummary(engineeringDamage()),repaired=aapaShipHistorySummary(engineeringRepaired());
  expect(damaged.systemDamage).toBeGreaterThanOrEqual(1);
  expect(repaired.systemDamage).toBe(damaged.systemDamage);
  expect(repaired.systemRecovery).toBeGreaterThanOrEqual(1);
  expect(repaired.manualRepairs).toBe(1);
  expect(repaired.repairParts).toBe(1);
  expect(repaired.hazardsCleared).toBeGreaterThanOrEqual(1);
  const later=shipHistoryRoute('repair').approach,lines=aapaShipHistoryLines(later);
  expect(lines.join(' ')).toContain('Earlier recorded losses');
  expect(lines.join(' ')).toContain('System repair orders: 1');
  expect(lines.join(' ')).toContain('not proof of readiness');
  const current=structuredClone(later);current.ship.systems.cargo.integrity=0;current.ship.hull=1;
  expect(aapaShipHistoryLines(current)).toEqual(lines);
 });
 it('distinguishes actual paid repair, historical fitting and subsequent removal from current fit',()=>{
  const summary=aapaShipHistorySummary(engineeringUpgraded());
  expect(summary.paidHullRepairs).toBe(1);
  expect(summary.equipmentChanges.at(-1)).toMatchObject({id:'reinforced_hull',change:'installed'});
  const installed=shipHistoryRoute('upgrade').approach,removed=shipHistoryRoute('removed').approach;
  expect(aapaShipHistoryLines(installed).join(' ')).toContain('was installed in the last recorded fitting change');
  expect(aapaShipHistoryLines(removed).join(' ')).toContain('was removed in the last recorded fitting change');
  expect(aapaShipHistorySummary(removed).equipmentChanges.map(e=>e.change)).toEqual(['installed','removed']);
  expect(removed.equipment.upgrades).not.toContain('reinforced_hull');
 });
 it('reflects actual trade and recruitment in the personal report, not inventory or initial crew',()=>{
  const traded=shipHistoryRoute('trade').reflection,recruited=shipHistoryRoute('recruit').reflection;
  expect(aapaShipHistorySummary(traded).tradeReceipts).toBeGreaterThan(0);
  expect(aapaShipHistoryLines(traded).join(' ')).toContain('recognised trade receipts');
  expect(aapaShipHistorySummary(recruited).recruits).toContain('sana');
  expect(aapaShipHistoryLines(recruited).join(' ')).toContain('Sana Mori joined');
 });
 it('requires recorded loss, not a current dead status or legacy assumption',()=>{
  // Isolated history-recording fixture: simulate the net state transition, not a
  // claim that a specific casualty occurred on the seeded playable route.
  const before=shipHistoryRoute('repair').decision,after=structuredClone(before);
  const c=after.crew[0];c.status='dead';c.hp=0;c.station=null;
  expect(aapaShipHistoryLines(after)).toEqual([]);
  recordNarrativeTransition(before,after,{type:'DIRECTOR_CHOOSE',choiceId:'finale.aid.2'});
  expect(aapaShipHistorySummary(after).losses).toEqual([c.id]);
  expect(aapaShipHistoryLines(after).join(' ')).toContain(c.name+' was lost earlier');
  const missing=structuredClone(after);missing.storyHistory.origin='migrated';missing.storyHistory.events=[];
  expect(aapaShipHistoryLines(missing)).toEqual([]);
 });
 it('does not manufacture history from current state, previews or malformed records',()=>{
  const s=shipHistoryRoute('upgrade').approach,empty=structuredClone(s);
  empty.storyHistory.events=[];empty.storyHistory.origin='migrated';
  expect(aapaShipHistoryLines(empty)).toEqual([]);
  const bad=structuredClone(empty);
  bad.storyHistory.events=[{sequence:1,kind:'engineering',subject:'cargo',detail:'integrity:3:99',turn:0,node:'aapa:supply'},{sequence:2,kind:'installation',subject:'not-an-item',detail:'installed',turn:0,node:'aapa:supply'}];
  expect(aapaShipHistoryLines(bad)).toEqual([]);
  expect(aapaShipHistoryLines({...s,nodeId:'aapa:registry'})).toEqual([]);
  expect(aapaShipHistoryLines({...s,phase:'combat'})).toEqual([]);
  expect(aapaShipHistoryLines(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
  const rejected=resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'return.personal.1'});
  expect(rejected.error).toBeTruthy();expect(aapaShipHistoryLines(rejected.state)).toEqual(aapaShipHistoryLines(s));
 });
 it('keeps derived records detached and choices unchanged across save round trips',()=>{
  for(const kind of ['repair','upgrade','removed','trade','recruit'] as const){
   for(const s of Object.values(shipHistoryRoute(kind))){
    const before=structuredClone(s),choices=availableDirectorChoices(s),summary=aapaShipHistorySummary(s),lines=aapaShipHistoryLines(s);
    const loaded=unwrap(wrap(s)).state!;
    expect(aapaShipHistorySummary(loaded)).toEqual(summary);
    expect(aapaShipHistoryLines(loaded)).toEqual(lines);
    summary.equipmentChanges.pop();summary.recruits.push('fake');lines.push('fake');
    expect(aapaShipHistorySummary(s).recruits).not.toContain('fake');
    expect(aapaShipHistoryLines(s)).not.toContain('fake');
    expect(availableDirectorChoices(s)).toEqual(choices);expect(s).toEqual(before);
   }
  }
 });
});
