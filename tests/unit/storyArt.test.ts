import {describe,it,expect} from 'vitest';
import {newGame} from '../../src/engine/game';
import {cinematicDescriptor} from '../../src/engine/cinematic';
import {composeCinematic} from '../../src/engine/cinematicComposition';
import {storyArtObjects,expeditionDetailObjects} from '../../src/presentation3d/story-art.mjs';
describe('CA05–06 story art',()=>{
 const start=()=>newGame({seed:42,difficulty:'story',mode:'aapa'});
 it('adds distinct story-specific geometry to the composed scene',()=>{
  const s=start();
  const cases=[['call.berth','docking-collar'],['ferryman.contact','distress-lamp'],['golden.offer','sample-assembly'],['lotus.clinic','letter'],['broken.entry','manual-stop'],['labyrinth.entry','physical-handrail'],['other.entry','registry-records'],['mine.hail','work-light-bank'],['vault.arrival','offline-paper-repository'],['sirens.signal','receiving-array'],['finale.approach','three-link-controller'],['return.report','expedition-journal']];
  for(const [scene,prop] of cases){
   s.director!.cursor.node=scene;
   const c=composeCinematic(cinematicDescriptor(s)!);
   const o=c.scene.objects.find(o=>o.name==='story:'+prop);
   expect(o,scene).toBeDefined();
   expect(o!.geometry.positions.length).toBeGreaterThan(0);
   expect(o!.geometry.positions.every(Number.isFinite)).toBe(true);
  }
 });
 it('reflects committed controller state without predicting outcomes',()=>{
  const s=start();s.director!.cursor.node='finale.approach';
  const a=storyArtObjects(cinematicDescriptor(s)!);
  s.director!.resolution={mode:'restore',links:1,oversight:true,aid:false};
  const b=storyArtObjects(cinematicDescriptor(s)!);
  expect(a[0].geometry.colors).not.toEqual(b[0].geometry.colors);
  s.director!.resolution={mode:'disable',links:0,oversight:false,aid:false};
  const c=storyArtObjects(cinematicDescriptor(s)!);
  expect(c[0].geometry.colors).not.toEqual(a[0].geometry.colors);
 });
 it('renders damage only when present and clears indicators after repair',()=>{
  const s=start();
  const names=()=>expeditionDetailObjects(cinematicDescriptor(s)!).map(o=>o.name);
  expect(names().some(n=>n.startsWith('expedition:fire:'))).toBe(false);
  s.ship.hull=1;s.ship.fires=['bridge'];s.ship.breaches=['engines'];
  expect(names()).toContain('expedition:fire:bridge');
  expect(names()).toContain('expedition:breach:engines');
  expect(names()).toContain('expedition:wear:2');
  s.ship.hull=s.ship.hullMax;s.ship.fires=[];s.ship.breaches=[];
  expect(names()).toHaveLength(1);
 });
 it('reflects installed equipment without mutating state',()=>{
  const s=start(),before=JSON.stringify(s);
  const a=expeditionDetailObjects(cinematicDescriptor(s)!);
  expect(JSON.stringify(s)).toBe(before);
  s.equipment.weapon='needle_laser';s.equipment.utility='wideband_scanner';
  const b=expeditionDetailObjects(cinematicDescriptor(s)!);
  expect(a[0].name).not.toBe(b[0].name);
  expect(a[0].geometry.colors).not.toEqual(b[0].geometry.colors);
 });
 it('does not invent an enemy during a neutral crossing',()=>{
  const s=start();s.director!.cursor.node='shores.contact';
  expect(storyArtObjects(cinematicDescriptor(s)!)).toEqual([]);
 });
});
