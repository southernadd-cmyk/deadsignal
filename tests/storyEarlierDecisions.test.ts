import {describe,it,expect} from 'vitest';
import {aapaEarlierDecisionLines} from '../src/content/aapaConsequences';
import {availableDirectorChoices} from '../src/engine/storyDirector';
import {wrap,unwrap} from '../src/storage/save';
import {newGame,resolve} from '../src/engine/game';
import {earlierDecisionRoute} from './fixtures/aapaConsequences';

describe('STORY05b earlier decisions remain relevant at later episodes',()=>{
 it('carries shelter, diagnostic-only contract, installed hardware, authorised audit and privacy into later choices',()=>{
  const r=earlierDecisionRoute('installed');
  expect(aapaEarlierDecisionLines(r.registry).join(' ')).toContain('offered Asha shelter without questioning');
  expect(aapaEarlierDecisionLines(r.arrival).join(' ')).toContain('received the authorised non-personal audit');
  const report=aapaEarlierDecisionLines(r.report);
  expect(report).toHaveLength(2);
  expect(report[0]).toContain('covers diagnostic traces only');
  expect(report[1]).toContain('scanner was installed earlier');
  expect(aapaEarlierDecisionLines(r.copy).join(' ')).toContain('respected the registry subject’s privacy');
  const damaged=structuredClone(r.report);damaged.equipment.utility=null;
  expect(aapaEarlierDecisionLines(damaged)).toEqual(report);
 });
 it('distinguishes declined services, held hardware and unresolved accounts without falsely granting permission',()=>{
  const held=earlierDecisionRoute('held'),declined=earlierDecisionRoute('declined');
  expect(aapaEarlierDecisionLines(held.registry)).toEqual([]);
  expect(aapaEarlierDecisionLines(held.arrival).join(' ')).toContain('recorded both accounts');
  expect(aapaEarlierDecisionLines(held.report)).toHaveLength(2);
  expect(aapaEarlierDecisionLines(held.report)[0]).toContain('declined additional broker services');
  expect(aapaEarlierDecisionLines(held.report)[1]).toContain('purchased diagnostic hardware earlier');
  expect(aapaEarlierDecisionLines(held.copy)).toEqual([]);
  expect(aapaEarlierDecisionLines(declined.arrival)).toEqual([]);
  expect(aapaEarlierDecisionLines(declined.report)).toHaveLength(1);
  expect(availableDirectorChoices(held.report).map(c=>c.id)).not.toContain('vault.report.1');
  expect(availableDirectorChoices(declined.report).map(c=>c.id)).not.toContain('vault.report.1');
 });
 it('requires matching committed facts, picks and history, not preview or fabricated memory',()=>{
  const s=earlierDecisionRoute('installed').report;
  const noHistory=structuredClone(s);noHistory.storyHistory.events=[];
  expect(aapaEarlierDecisionLines(noHistory)).toEqual([]);
  const noPicks=structuredClone(s);noPicks.director!.picks=[];
  expect(aapaEarlierDecisionLines(noPicks)).toEqual([]);
  const noFacts=structuredClone(s);noFacts.director!.facts=[];
  expect(aapaEarlierDecisionLines(noFacts)).toEqual([]);
  const contradictory=structuredClone(s);
  contradictory.director!.facts.push('contract.services_declined');
  contradictory.director!.picks.push({scene:'golden.contract',choice:'golden.contract.2'});
  contradictory.storyHistory.events.push({sequence:contradictory.storyHistory.events.length+1,kind:'choice',subject:'golden.contract',detail:'golden.contract.2',turn:0,node:'aapa:supply'});
  expect(aapaEarlierDecisionLines(contradictory)).toEqual([aapaEarlierDecisionLines(s)[1]]);
  const wrongScene=structuredClone(s);wrongScene.director!.cursor.node='vault.dispatch';
  expect(aapaEarlierDecisionLines(wrongScene)).toEqual([]);
  expect(aapaEarlierDecisionLines({...s,nodeId:'aapa:registry'})).toEqual([]);
  expect(aapaEarlierDecisionLines({...s,phase:'combat'})).toEqual([]);
  expect(aapaEarlierDecisionLines(newGame({seed:42,difficulty:'story',mode:'slice'}))).toEqual([]);
  const rejected=resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'golden.contract.2'});
  expect(rejected.error).toBeTruthy();
  expect(aapaEarlierDecisionLines(rejected.state)).toEqual(aapaEarlierDecisionLines(s));
 });
 for(const kind of ['installed','held','declined'] as const)it('keeps '+kind+' reactions deterministic, detached and save-safe',()=>{
  for(const s of Object.values(earlierDecisionRoute(kind))){
   const snapshot=structuredClone(s),choices=availableDirectorChoices(s),lines=aapaEarlierDecisionLines(s);
   expect(aapaEarlierDecisionLines(unwrap(wrap(s)).state!)).toEqual(lines);
   lines.push('fake');
   expect(aapaEarlierDecisionLines(s)).not.toContain('fake');
   expect(availableDirectorChoices(s)).toEqual(choices);
   expect(s).toEqual(snapshot);
  }
 });
});
