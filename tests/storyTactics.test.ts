import {describe,it,expect} from 'vitest';
import {newGame,resolve,actionProblem} from '../src/engine/game';
import {projectRound} from '../src/engine/combat';
import {aapaTacticalBrief,aapaTacticalCue} from '../src/content/aapaTactics';
import {wrap,unwrap,validateState} from '../src/storage/save';
import {step} from './fixtures/aapaResume';
import {tacticalFight,tacticalRoundTwo} from './fixtures/aapaTactics';
import {patrolRetreated,patrolVictory} from './fixtures/aapaCrew';

describe('STORY04f tactical storytelling',()=>{
 it('binds the current intent to the actual ongoing patrol and separates plans from outcomes',()=>{
  const s=tacticalFight();
  expect(aapaTacticalCue(s)).toContain('Round 1, '+s.combat!.intent.name);
  expect(aapaTacticalBrief(s)).toContain('No round has been resolved yet.');
  const start=structuredClone(s);
  expect(actionProblem(s,{type:'QUEUE',order:{kind:'brace'}})).toBeNull();
  expect(s).toEqual(start);
  const queued=step(s,{type:'QUEUE',order:{kind:'brace'}});
  expect(aapaTacticalBrief(queued)).toContain('Planned, not executed: Brace for impact.');
  expect(aapaTacticalBrief(queued)).toContain('Plan: 1 of 2 command points queued. No queued order has executed yet.');
  expect(queued.ship).toEqual(s.ship);expect(queued.combat!.enemy).toEqual(s.combat!.enemy);
  const snapshot=structuredClone(queued);
  projectRound(queued);aapaTacticalBrief(queued).pop();expect(queued).toEqual(snapshot);
  expect(aapaTacticalBrief(step(queued,{type:'UNDO'}))).toEqual(aapaTacticalBrief(s));
  expect(aapaTacticalBrief(step(queued,{type:'CLEAR_ORDERS'}))).toEqual(aapaTacticalBrief(s));
  expect(aapaTacticalBrief(unwrap(wrap(queued)).state!)).toEqual(aapaTacticalBrief(queued));
 });
 it('reports real resolved rounds and next intent; projected victory is not an actual result',()=>{
  const second=tacticalRoundTwo();expect(second.combat!.round).toBe(2);
  expect(second.combat!.lastReport.length).toBeGreaterThan(0);
  const report=aapaTacticalBrief(second);
  expect(report[0]).toContain('Round 2, '+second.combat!.intent.name);
  expect(report.filter(l=>l.startsWith('Recorded: '))).toEqual(second.combat!.lastReport.map(l=>'Recorded: '+l));
  expect(report).not.toContain('Planned, not executed: Brace for impact.');
  const weak=tacticalFight();weak.combat!.enemy.hull=1;weak.combat!.enemy.shield=0;
  const fire=step(weak,{type:'QUEUE',order:{kind:'fire',target:'hull'}});
  expect(projectRound(fire).state.combat).toBeNull();
  expect(aapaTacticalBrief(fire)).toContain('No round has been resolved yet.');
  expect(aapaTacticalBrief(fire).join(' ')).not.toMatch(/breaks apart|salvage:|patrol was destroyed/i);
  expect(aapaTacticalBrief(patrolVictory())).toEqual([]);
  expect(aapaTacticalBrief(patrolRetreated())).toEqual([]);
  expect(validateState(second)).toBeNull();
 });
 it('uses actual hazards and readings, no stale or unrelated combat narrative',()=>{
  const s=tacticalFight();s.ship.fires=['cargo'];s.ship.breaches=['bridge'];s.ship.oxygen=2;s.ship.systems.cargo.integrity=2;
  const report=aapaTacticalBrief(s);
  expect(report).toContain('Active fire in Cargo. Damage control has not cleared it.');
  expect(report).toContain('Active breach in Bridge. Damage control has not cleared it.');
  expect(report).toContain('Cargo integrity 2 of 3.');
  expect(report.some(l=>l.startsWith('Oxygen is critically low.'))).toBe(true);
  const mismatched=structuredClone(s);mismatched.director!.battle!.key='unrelated';
  expect(aapaTacticalBrief(mismatched)).toEqual([]);
  const stale=structuredClone(s);stale.director!.picks.push({scene:'shores.contact',choice:'shores.contact.4'});
  expect(aapaTacticalCue(stale)).toBeUndefined();
  expect(aapaTacticalBrief({...s,director:null})).toEqual([]);
  expect(aapaTacticalBrief(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
  expect(resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'shores.victory.1'}).state).toBe(s);
 });
});
