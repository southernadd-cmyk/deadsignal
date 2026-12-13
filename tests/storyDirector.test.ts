import {describe,it,expect} from 'vitest';
import {newGame} from '../src/engine/game';
import {freshDirector,availableDirectorChoices,directorChoose,directorEnterOptional,availableOptionalEpisodes,directorRouteContract} from '../src/engine/storyDirector';
import {wrap,unwrap,migrate,validateState} from '../src/storage/save';
const start=()=>{const s=newGame({seed:42,difficulty:'standard'});s.director=freshDirector();return s;};
describe('SG06A director',()=>{
 it('keeps legacy modes disabled and migrates without inventing choices',()=>{
  const s=newGame({seed:42,difficulty:'standard'});expect(s.director).toBeNull();
  s.schemaVersion=15;Reflect.deleteProperty(s,'director');expect(migrate(s).director).toBeNull();
  expect(validateState(s)).toBeNull();
 });
 it('commits a local choice on a copy and persists it',()=>{
  const s=start();const r=directorChoose(s,'call.berth.1');
  expect(r.error).toBeNull();expect(s.director!.facts).toEqual([]);
  expect(r.state.director!.facts).toContain('evidence.dispatch_receipt');
  const loaded=unwrap(wrap(r.state)).state!;
  expect(loaded.director).toEqual(r.state.director);
  expect(directorChoose(loaded,'call.berth.1').error).not.toBeNull();
  expect(availableDirectorChoices(loaded)).toEqual([]); // travel adapter not implemented
 });
 it('schedules optional scenes only in authored windows, returns once',()=>{
  let s=start();expect(availableOptionalEpisodes(s)).toEqual([]);
  s.director!.cursor.node='golden.depart';
  expect(availableOptionalEpisodes(s)).toEqual(['04','05','09']);
  s=directorEnterOptional(s,'04');expect(availableOptionalEpisodes(s)).toEqual([]);
  s=directorChoose(s,'lotus.clinic.3').state;
  s=directorChoose(s,'lotus.end.1').state;
  expect(s.director!.cursor.node).toBe('golden.depart');
  expect(availableOptionalEpisodes(s)).not.toContain('04');
  expect(validateState(s)).toBeNull();
 });
 it('rechecks costs and hazards, never spends twice',()=>{
  let s=start();s.director!.cursor.node='golden.depart';s=directorEnterOptional(s,'04');
  s.inventory.supplies=0;expect(directorChoose(s,'lotus.clinic.1').error).not.toBeNull();
  s.inventory.supplies=1;s.ship.fires.push('bridge');
  expect(availableDirectorChoices(s)).toEqual([]);
  s.ship.fires=[];
  const r=directorChoose(s,'lotus.clinic.1');expect(r.error).toBeNull();
  expect(r.state.inventory.supplies).toBe(0);expect(s.inventory.supplies).toBe(1);
  expect(directorChoose(r.state,'lotus.clinic.1').error).not.toBeNull();
 });
 it('rechecks crew capabilities and earlier evidence',()=>{
  const s=start();s.director!.cursor.node='labyrinth.entry';
  s.crew.forEach(c=>c.skills.engineering=0);
  expect(availableDirectorChoices(s).map(c=>c.id)).toEqual(['labyrinth.entry.4']);
  s.crew[0].skills.engineering=2;
  expect(availableDirectorChoices(s).map(c=>c.id)).toContain('labyrinth.entry.2');
  s.crew[0].status='down';
  expect(directorChoose(s,'labyrinth.entry.2').error).not.toBeNull();
  s.director!.cursor.node='vault.dispatch';
  expect(availableDirectorChoices(s).map(c=>c.id)).toEqual(['vault.dispatch.2']);
 });
 it('routes closed contracts and rejects corrupt saved context',()=>{
  const s=start();s.director!.cursor.node='vault.contract_gate';
  expect(directorRouteContract(s).director!.cursor.node).toBe('vault.depart');
  s.director!.cursor.resume='call.berth';
  expect(validateState(s)).toContain('director');
 });
});
