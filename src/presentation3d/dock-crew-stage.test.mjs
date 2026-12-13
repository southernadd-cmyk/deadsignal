import {describe,it,expect} from 'vitest';
import {createDockStage,createCrewStage} from './dock-crew-stage.mjs';
describe('UI3D-01E dock and crew',()=>{
 it('links supplied dock cards to actual meshes, not invented offers',()=>{
  const opts={seed:123,cards:{f:'fuel',s:'supplies',p:'parts',h:'hull-plating',hire:'hire-candidate',bad:'unknown'},labels:{f:'[fuel]',s:'[supplies]',p:'[parts]',h:'[hull]',hire:'[hire]',bad:'[bad]'},hireCandidate:{id:'mara',status:'ok'}};
  const before=structuredClone(opts),s=createDockStage(opts);expect(s).toEqual(createDockStage(opts));expect(opts).toEqual(before);
  expect(Object.keys(s.focusTargets)).toEqual(['f','s','p','h','hire']);
  for(const t of Object.values(s.focusTargets))expect(s.objects.some(o=>o.name===t.object)).toBe(true);
  expect(createDockStage({...opts,hireCandidate:null}).focusTargets.hire).toBeUndefined();
 });
 it('supports 12 canonical crew, keeps labels and provides a forward focus pose',()=>{
  const ids=['mara','ivo','nia','elias','sana','tomas','vesper','rafi','amara','dax','lyra','kit'];
  const crew=ids.map(id=>({id,status:'ok'})),cards=Object.fromEntries(ids.map(id=>['card-'+id,id])),labels=Object.fromEntries(ids.map(id=>['card-'+id,'[label '+id+']']));
  const opts={crew,cards,labels},before=structuredClone(opts),s=createCrewStage(opts);expect(s).toEqual(createCrewStage(opts));expect(opts).toEqual(before);
  expect(s.objects.filter(o=>o.name.startsWith('crew:'))).toHaveLength(12);
  expect(Object.keys(s.focusTargets)).toHaveLength(12);for(const t of Object.values(s.focusTargets))expect(t.offset).toEqual([0,0,.65]);
 });
 it('does not invent crew and respects absent or deceased candidates',()=>{
  const s=createCrewStage({crew:[{id:'mara',status:'dead'},{id:'ivo',status:'down'}],cards:{a:'mara',b:'ivo'},labels:{a:'[a]',b:'[b]'}});
  expect(s.objects.some(o=>o.name==='crew:mara')).toBe(false);expect(s.objects.find(o=>o.name==='crew:ivo').rotation[2]).toBe(Math.PI/2);expect(Object.keys(s.focusTargets)).toEqual(['b']);
  expect(()=>createCrewStage({crew:Array.from({length:13},(_,i)=>({id:String(i),status:'ok'}))})).toThrow();
 });
});
