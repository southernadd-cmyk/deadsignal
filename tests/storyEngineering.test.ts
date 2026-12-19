import {describe,it,expect} from 'vitest';
import {newGame,resolve,actionProblem} from '../src/engine/game';
import {aapaEngineeringReport} from '../src/content/aapaEngineering';
import {engineeringEventText} from '../src/engine/storyHistory';
import {ITEMS} from '../src/content/equipment';
import {SYSTEM_NAMES} from '../src/engine/types';
import {wrap,unwrap,validateState} from '../src/storage/save';
import {engineeringDamage,engineeringRepaired,engineeringUpgraded} from './fixtures/aapaEngineering';
import {step} from './fixtures/aapaResume';

describe('STORY04c engineering narrative',()=>{
 it('records actual net damage, hazard clearance and repair with actual parts used',()=>{
  const damaged=engineeringDamage(),events=damaged.storyHistory.events.filter(e=>e.kind==='engineering');
  expect(events).toContainEqual(expect.objectContaining({subject:'cargo',detail:'integrity:3:2'}));
  expect(aapaEngineeringReport(damaged)).toContain('Active fire in '+SYSTEM_NAMES.cargo+'.');
  const cleared=step(damaged,{type:'CONTROL_HAZARD',system:'cargo',hazard:'fire'});
  expect(cleared.storyHistory.events.at(-1)).toEqual(expect.objectContaining({kind:'engineering',subject:'cargo',detail:'fire:cleared'}));
  const before=structuredClone(cleared);
  expect(actionProblem(cleared,{type:'REPAIR',system:'cargo'})).toBeNull();
  expect(cleared).toEqual(before);
  const repaired=step(cleared,{type:'REPAIR',system:'cargo'});
  expect(repaired.inventory.parts).toBe(cleared.inventory.parts-1);
  expect(repaired.storyHistory.events).toContainEqual(expect.objectContaining({kind:'engineering',subject:'cargo',detail:'integrity:2:3:1'}));
  expect(aapaEngineeringReport(repaired).join(' ')).toContain('Repair used 1 spare part.');
  expect(aapaEngineeringReport(repaired)).not.toContain('Active fire in '+SYSTEM_NAMES.cargo+'.');
  const rejected=resolve(repaired,{type:'REPAIR',system:'cargo'});
  expect(rejected.error).not.toBeNull();expect(rejected.state).toBe(repaired);
  expect(aapaEngineeringReport(unwrap(wrap(repaired)).state!)).toEqual(aapaEngineeringReport(repaired));
  const snapshot=structuredClone(repaired);aapaEngineeringReport(repaired).pop();expect(repaired).toEqual(snapshot);
 });
 it('records a paid hull repair and actual installed upgrade, not guessed current health',()=>{
  const s=engineeringUpgraded(),lines=aapaEngineeringReport(s);
  expect(s.equipment.upgrades).toContain('reinforced_hull');
  expect(s.storyHistory.events.some(e=>e.kind==='engineering'&&e.subject==='hull'&&e.detail.startsWith('hull:'))).toBe(true);
  expect(s.storyHistory.events.some(e=>e.kind==='installation'&&e.subject==='reinforced_hull'&&e.detail==='installed')).toBe(true);
  expect(lines.some(l=>l.startsWith('Fitted upgrade:'))).toBe(true);
  expect(lines.some(l=>l.includes('Installed '+ITEMS.reinforced_hull.name+'.'))).toBe(true);
  const dock=step(s,{type:'REVISIT_DOCK'}),removed=step(dock,{type:'REMOVE_ITEM',slot:'upgrade',itemId:'reinforced_hull'});
  expect(aapaEngineeringReport(removed)).toContain('No ship upgrades fitted.');
  expect(aapaEngineeringReport(removed).some(l=>l.includes('Removed '+ITEMS.reinforced_hull.name+'.'))).toBe(true);
  expect(validateState(removed)).toBeNull();
 });
 it('accepts old saves without engineering events and refuses malformed new records',()=>{
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  expect(unwrap(wrap(s)).error).toBeNull();
  expect(aapaEngineeringReport(s)).toContain('No engineering changes recorded yet.');
  const bad=engineeringRepaired();const event=bad.storyHistory.events.find(e=>e.kind==='engineering')!;
  event.detail='integrity:3:99';
  expect(engineeringEventText(event.subject,event.detail)).toBeUndefined();
  expect(validateState(bad)).toContain('invalid engineering record');
  expect(aapaEngineeringReport(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
 });
});
