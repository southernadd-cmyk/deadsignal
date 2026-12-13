import {describe,it,expect} from 'vitest';
import {createTitleStage,createBridgeStage,sampleTitleIdle} from './title-bridge.mjs';
import {interiorPreset,INTERIOR_ROOMS} from './geometry.mjs';
describe('UI3D title and bridge',()=>{
 it('builds deterministic title with unpowered relay and no focus links',()=>{
  const a=createTitleStage({seed:2187});expect(a).toEqual(createTitleStage({seed:2187}));
  expect(a.objects.map(o=>o.name)).toEqual(['wayfarer','dead-relay']);expect(a.objects[1].geometry.emission.every(x=>x===0)).toBe(true);expect(a.focusTargets).toEqual({});
  expect(sampleTitleIdle(a,9000)).not.toEqual(sampleTitleIdle(a,0));expect(sampleTitleIdle(a,9000,{reducedMotion:true})).toEqual(sampleTitleIdle(a,0));
 });
 it('preserves exactly eight room systems, actual crew and caller labels without mutation',()=>{
  const state=interiorPreset('damage'),before=structuredClone(state),roomCards=Object.fromEntries(INTERIOR_ROOMS.map(id=>['room-'+id,id]));
  const labels=Object.fromEntries(['br-nav','br-ship','br-crew','br-dock',...Object.keys(roomCards)].map(id=>[id,'[label '+id+']']));
  const a=createBridgeStage({seed:1,state,roomCards,labels});expect(a).toEqual(createBridgeStage({seed:1,state,roomCards,labels}));expect(state).toEqual(before);
  expect(a.interior.rooms.map(r=>r.id)).toEqual(INTERIOR_ROOMS);expect(a.interior.rooms.find(r=>r.id==='engines').fire).toBe(true);
  expect(Object.keys(a.focusTargets)).toHaveLength(12);
  for(const [id,target] of Object.entries(a.focusTargets)){expect(a.objects.some(o=>o.name===target.object)).toBe(true);expect(target.label).toBe(labels[id]);}
  const reactor=a.objects.find(o=>o.name==='reactor');expect(Math.abs(reactor.position[0])).toBeGreaterThan(0);
 });
 it('does not invent missing labels, crew, rooms or links',()=>{
  const state=interiorPreset();state.crew=[];const a=createBridgeStage({state,roomCards:{fake:'unknown'},labels:{'br-crew':'Crew',fake:'Fake'}});
  expect(a.focusTargets).toEqual({});expect(a.objects.some(o=>o.name==='crew-group')).toBe(false);
  expect(()=>createBridgeStage({state:{ship:{systems:{}},crew:[]}})).toThrow();
 });
});
