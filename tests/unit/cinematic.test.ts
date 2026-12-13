import {describe,it,expect} from 'vitest';
import {newGame,resolve} from '../../src/engine/game';
import {makeCrew} from '../../src/content/crew';
import {AAPA_EPISODES} from '../../src/engine/episodeGraph';
import {cinematicDescriptor,cinematicDirection} from '../../src/engine/cinematic';

describe('CA01 cinematic composition',()=>{
 const start=()=>newGame({seed:42,difficulty:'story',mode:'aapa'});
 it('covers every authored beat across all fourteen episodes',()=>{
  expect(AAPA_EPISODES.episodes).toHaveLength(14);
  for(const scene of AAPA_EPISODES.scenes)expect(cinematicDirection(scene.id),scene.id).not.toBeNull();
  expect(cinematicDirection('unknown')).toBeNull();
 });
 it('is deterministic and cannot alter game state or RNG',()=>{
  const s=start(),before=JSON.stringify(s);
  expect(cinematicDescriptor(s)).toEqual(cinematicDescriptor(structuredClone(s)));
  expect(JSON.stringify(s)).toBe(before);
  const d=cinematicDescriptor(s)!;
  d.cast[0].name='changed';d.ship.fires.push('bridge');d.art.motif='changed';
  expect(JSON.stringify(s)).toBe(before);
  expect(cinematicDescriptor(s)!.art.motif).not.toBe('changed');
 });
 it('casts only actual living roster and marks incapacitation and injury',()=>{
  const s=start();s.crew[0].status='dead';s.crew[1].status='down';s.crew[1].hp=0;
  s.crew[2].hp=4;s.crew.push(makeCrew('sana'));
  const d=cinematicDescriptor(s)!;
  expect(d.cast.map(c=>c.id)).toEqual(['ivo','nia','sana']);
  expect(d.cast[0].pose).toBe('resting');expect(d.cast[1].injured).toBe(true);
  expect(d.cast[2].portrait).toBe(s.crew[3].portrait);
 });
 it('does not show future passengers, opponents or resolution',()=>{
  const s=start(),d=cinematicDescriptor(s)!;
  expect(d.passengers).toBe(0);expect(d.combat).toBeNull();expect(d.links).toBe(0);
  expect(d.resolution).toBeNull();expect(d.indexDisabled).toBe(false);
  s.director!.passengers={count:7,status:'aboard'};
  expect(cinematicDescriptor(s)!.passengers).toBe(7);
  s.director!.passengers.status='transferred';
  expect(cinematicDescriptor(s)!.passengers).toBe(0);
 });
 it('changes composition on real story choice and actual state changes',()=>{
  const s=start(),d=cinematicDescriptor(s)!;
  const next=resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.3'});
  expect(next.error).toBeNull();
  expect(cinematicDescriptor(next.state)!.sceneId).toBe('call.depart');
  expect(cinematicDescriptor(next.state)!.key).not.toBe(d.key);
  s.ship.hull-=1;s.ship.fires.push('bridge');s.equipment.utility='wideband_scanner';
  const changed=cinematicDescriptor(s)!;
  expect(changed.ship.hull).toBe(s.ship.hull);expect(changed.ship.fires).toEqual(['bridge']);
  expect(changed.ship.utility).toBe('wideband_scanner');expect(changed.key).not.toBe(d.key);
 });
 it('leaves legacy game modes unchanged',()=>{
  expect(cinematicDescriptor(newGame({seed:42,difficulty:'story',mode:'slice'}))).toBeNull();
 });
});
