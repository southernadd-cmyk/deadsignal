import {describe,it,expect} from 'vitest';
import {newGame} from '../../src/engine/game';
import {makeCrew} from '../../src/content/crew';
import {AAPA_EPISODES} from '../../src/engine/episodeGraph';
import {cinematicDescriptor} from '../../src/engine/cinematic';
import {composeCinematic,portraitLayers} from '../../src/engine/cinematicComposition';
describe('CA03–04 cinematic composition',()=>{
 const start=()=>newGame({seed:42,difficulty:'story',mode:'aapa'});
 it('builds valid procedural geometry and cameras for every authored beat',()=>{
  const s=start();
  for(const beat of AAPA_EPISODES.scenes){
   s.director!.cursor.node=beat.id;
   const c=composeCinematic(cinematicDescriptor(s)!);
   expect(c.scene.objects.length,beat.id).toBeGreaterThan(0);
   expect(c.scene.camera.eye.every(Number.isFinite)).toBe(true);
   expect(c.scene.camera.height).toBeGreaterThan(0);
   expect(c.scene.narrative?.cast).toEqual([]);
   expect(c.scene.objects.every(o=>!o.name.startsWith('cast:'))).toBe(true);
   expect(c.scene.background.every(v=>v>=0&&v<=1)).toBe(true);
  }
 });
 it('retains identity and status without casting dead or absent crew',()=>{
  const s=start();s.crew[0].status='dead';s.crew[1].status='down';s.crew[1].hp=0;
  s.crew[2].hp=4;s.crew.push(makeCrew('sana'));
  const d=cinematicDescriptor(s)!;
  const layers=portraitLayers(d);
  expect(layers.map(x=>x.id)).toEqual(['nia','sana','ivo']);
  expect(layers[2].caption).toContain('incapacitated');
  expect(layers[0].caption).toContain('injured');
  expect(layers[1].portrait).toBe(s.crew[3].portrait);
  for(const p of layers){
   expect(p.x+p.width).toBeLessThanOrEqual(1);
   expect(p.y+p.height).toBeLessThanOrEqual(1);
  }
 });
 it('limits visual montage but preserves full roster',()=>{
  const s=start();s.crew.push(makeCrew('sana'),makeCrew('rafi'));
  const c=composeCinematic(cinematicDescriptor(s)!);
  expect(c.portraits).toHaveLength(3);expect(c.roster).toHaveLength(5);
 });
 it('is deterministic and does not mutate source state',()=>{
  const s=start(),before=JSON.stringify(s);
  const d=cinematicDescriptor(s)!;
  const a=composeCinematic(d),b=composeCinematic(d);
  expect(a.scene.camera).toEqual(b.scene.camera);
  expect(a.portraits).toEqual(b.portraits);
  expect(a.scene.objects[0].geometry.colors).toEqual(b.scene.objects[0].geometry.colors);
  expect(JSON.stringify(s)).toBe(before);
 });
 it('uses no generic hostile patrol during neutral passage',()=>{
  const s=start();s.director!.cursor.node='shores.contact';
  const c=composeCinematic(cinematicDescriptor(s)!);
  expect(c.scene.objects.some(o=>o.name==='patrol')).toBe(false);
 });
 it('supports an empty living roster without invented portraits',()=>{
  const s=start();s.crew.forEach(c=>c.status='dead');
  expect(portraitLayers(cinematicDescriptor(s)!)).toEqual([]);
 });
});
