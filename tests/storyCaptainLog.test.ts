import {describe,it,expect} from 'vitest';
import {newGame} from '../src/engine/game';
import {aapaCaptainLog} from '../src/content/aapaCaptainLog';
import {wrap,unwrap} from '../src/storage/save';
import {choose,step,suspendedAt} from './fixtures/aapaResume';

describe('STORY04a read-only captain’s log',()=>{
 it('reports the real mission, authorisation and arrival without predicting travel',()=>{
  const start=newGame({seed:42,difficulty:'story',mode:'aapa'});
  expect(aapaCaptainLog(start)[0]).toContain('Orbital Area-11');
  expect(aapaCaptainLog(start)[1]).toContain('A Name on the Wire');
  expect(aapaCaptainLog(start)).not.toContain('Next planned stop: First gateway approach. Departure has not been authorised.');
  const ready=choose(start,'call.berth.3');
  expect(aapaCaptainLog(ready)).toContain('Next planned stop: First gateway approach. Departure has not been authorised.');
  const pending=step(ready,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
  expect(aapaCaptainLog(pending)[0]).toContain('Orbital Area-11');
  expect(aapaCaptainLog(pending)).toContain('Departure authorised for First gateway approach. The jump has not been made.');
  expect(pending.inventory).toEqual(ready.inventory);
  const arrived=step(pending,{type:'JUMP',to:'aapa:courier'});
  expect(aapaCaptainLog(arrived)[0]).toContain('First gateway approach');
  expect(aapaCaptainLog(arrived)[1]).toContain('The Ferryman');
  expect(aapaCaptainLog(arrived).join(' ')).not.toContain('The jump has not been made');
  const loaded=unwrap(wrap(arrived));expect(loaded.error).toBeNull();
  expect(aapaCaptainLog(loaded.state!)).toEqual(aapaCaptainLog(arrived));
 });
 it('reports only actual current condition and events, without changing the state',()=>{
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  // Isolated presentation fixture for damage and crew status; not a simulated injury.
  s.ship.hull=12;s.ship.oxygen=4;s.crew[0].status='down';s.crew[0].hp=0;
  s.crew[1].status='dead';s.crew[1].hp=0;
  const snapshot=structuredClone(s),lines=aapaCaptainLog(s);
  expect(lines).toContain('Ship condition: Hull 12 of '+s.ship.hullMax+'. Oxygen 4 of '+s.ship.oxygenMax+'.');
  expect(lines).toContain('Stores: '+s.inventory.fuel+' fuel, '+s.inventory.supplies+' supplies, '+s.inventory.parts+' spare parts.');
  expect(lines).toContain('Crew report: 1 conscious, 1 incapacitated, 1 lost.');
  expect(lines).toContain('Latest recorded event: '+s.log.at(-1)!.text);
  lines.pop();expect(s).toEqual(snapshot);expect(aapaCaptainLog(s)).toHaveLength(lines.length+1);
  expect(aapaCaptainLog(s).join(' ')).not.toContain('rescued');
 });
 it('reports a suspended main mission but not a completed return',()=>{
  const main=suspendedAt('golden.depart');
  const optional=step(main,{type:'DIRECTOR_OPTIONAL',episodeId:'04'});
  expect(aapaCaptainLog(optional)[1]).toContain('Lotus');
  expect(aapaCaptainLog(optional).join(' ')).toContain('The main mission, The Golden Chain');
  expect(aapaCaptainLog(optional).join(' ')).toContain('is suspended');
  const returned=choose(choose(optional,'lotus.clinic.3'),'lotus.end.1');
  expect(aapaCaptainLog(returned)[1]).toContain('The Golden Chain');
  expect(aapaCaptainLog(returned).join(' ')).not.toContain('is suspended');
 });
 it('does not alter legacy, active combat, dock encounter or terminal presentation',()=>{
  const legacy=newGame({seed:42,difficulty:'story',mode:'slice'});
  expect(aapaCaptainLog(legacy)).toEqual([]);
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  for(const phase of ['combat','encounter','ended'] as const)expect(aapaCaptainLog({...s,phase})).toEqual([]);
 });
});
