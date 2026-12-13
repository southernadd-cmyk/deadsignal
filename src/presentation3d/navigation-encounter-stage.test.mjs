import {describe,it,expect} from 'vitest';
import {createNavigationStage,createJumpStage,createEncounterStage} from './navigation-encounter-stage.mjs';
import {navigationPreset,sampleJump} from './navigation.mjs';
describe('UI3D-01D stage adapters',()=>{
 it('links only offered visible routes and preserves authoritative costs and reasons',()=>{
  const sector=navigationPreset(1),before=structuredClone(sector);
  const routes=sector.edges.filter(e=>e.visible&&e.from===sector.current);
  const routeCards=Object.fromEntries(routes.map(e=>['card-'+e.to,e.to]));routeCards.hidden='exit';
  const labels=Object.fromEntries(Object.keys(routeCards).map(k=>[k,'[label '+k+']']));
  const s=createNavigationStage({sector,routeCards,labels});
  expect(s).toEqual(createNavigationStage({sector,routeCards,labels}));expect(sector).toEqual(before);
  expect(s.focusTargets.hidden).toBeUndefined();expect(Object.keys(s.focusTargets)).toHaveLength(routes.length);
  for(const e of routes){const r=s.navigation.routes.find(r=>r.id===e.to);expect(r.fuel).toBe(e.fuel);expect(r.supplies).toBe(e.supplies);expect(r.available).toBe(e.available);if(!e.available)expect(r.reason).toBe(e.reason);
   const t=s.focusTargets['card-'+e.to];expect(s.objects.some(o=>o.name===t.object)).toBe(true);expect(s.objects.some(o=>o.name===t.relatedObjects[0])).toBe(true);}
  expect(s.objects.some(o=>o.name==='contact:exit')).toBe(false);
 });
 it('uses existing jump sequence without mutating sector or adding focus stops',()=>{
  const sector=navigationPreset(0),before=structuredClone(sector),route=sector.edges.find(e=>e.available);
  const s=createJumpStage({sector,to:route.to});expect(s.focusTargets).toEqual({});expect(s.jump.duration).toBe(2400);expect(sampleJump(s,2400).finished).toBe(true);expect(sector).toEqual(before);
  expect(()=>createJumpStage({sector,to:'exit'})).toThrow();
 });
 it('preserves narrative strings and only links supplied existing objects and conscious crew',()=>{
  const opts={stage:'bridge',title:'[title]',text:'[exact current text]',cast:[{id:'mara',status:'ok'},{id:'ivo',status:'down'}],choiceTargets:{talk:'cast:mara',absent:'cast:ivo',fake:'missing'},labels:{talk:'[talk]',absent:'[absent]',fake:'[fake]'}};
  const before=structuredClone(opts),s=createEncounterStage(opts);expect(s).toEqual(createEncounterStage(opts));expect(opts).toEqual(before);
  expect(s.narrative.title).toBe(opts.title);expect(s.narrative.text).toBe(opts.text);expect(s.narrative.cast).toEqual(['mara']);expect(s.focusTargets).toEqual({talk:{object:'cast:mara',label:'[talk]'}});
 });
});
