import {describe,it,expect} from 'vitest';
import {createNavigationStage} from './navigation-encounter-stage.mjs';
import {navigationPreset} from './navigation.mjs';
import {createCrewStage,createDockStage} from './dock-crew-stage.mjs';
import {highContrastGeometry} from './stage-contrast.mjs';
import {framingObject} from './stage-framing.mjs';
describe('H3C scene clarity',()=>{
 it('enlarges markers and only marks actual blocked offered routes',()=>{
  const sector=navigationPreset(1),before=structuredClone(sector),s=createNavigationStage({sector});
  expect(sector).toEqual(before);expect(s.objects.filter(o=>o.name.startsWith('blocked:')).map(o=>o.name)).toEqual(s.navigation.routes.filter(r=>!r.available).map(r=>'blocked:'+r.id));
  expect(s.objects.filter(o=>o.name.startsWith('marker:')).every(o=>o.scale>1)).toBe(true);
 });
 it('fits crew to figures instead of decorative deck and dock to actionable berth',()=>{
  const s=createCrewStage({crew:[{id:'mara',status:'ok'}]});
  expect(s.objects.filter(o=>framingObject(s,o)).map(o=>o.name)).toEqual(['crew:mara']);
  const d=createDockStage();expect(framingObject(d,d.objects.find(o=>o.name==='station-berth'))).toBe(false);
  expect(d.objects.find(o=>o.name==='fuel').scale).toBeGreaterThan(1);
 });
 it('preserves flat face and material distinctions in high contrast',()=>{
  const g={positions:[0,0,0,1,0,0,0,1,0],colors:[.5,.5,.5,.5,.5,.5,.1,.1,.1],normals:[0,1,0,1,0,0,0,0,1],emission:[0,0,0]};
  const p=g.positions.slice();highContrastGeometry(g);
  expect(g.positions).toEqual(p);expect(g.emission).toEqual([1,1,1]);expect(g.colors[0]).toBeGreaterThan(g.colors[3]);expect(g.colors[3]).toBeGreaterThan(g.colors[6]);
 });
});
