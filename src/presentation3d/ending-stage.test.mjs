import {describe,it,expect} from 'vitest';
import {createEndingStage} from './ending-stage.mjs';
import campaign from '../../content/dead-signal/campaign.content06.json' with {type:'json'};
describe('UI3D-01G ending tableaux',()=>{
 for(const variant of campaign.finale.variants){
  it('preserves canonical '+variant.id,()=>{
   const opts={seed:31,endingId:variant.endingId,variantId:variant.id,title:variant.title,text:variant.text,cost:variant.cost,future:variant.future};
   const before=structuredClone(opts),s=createEndingStage(opts);
   expect(s).toEqual(createEndingStage(opts));expect(opts).toEqual(before);
   const {seed,...ending}=opts;expect(s.ending).toEqual(ending);expect(s.focusTargets).toEqual({});expect(s.idleMotion).toBeUndefined();
   const names=s.objects.map(o=>o.name);
   expect(names.includes('local-test-link')).toBe(variant.endingId==='restore');
   expect(names.includes('controller')).toBe(variant.endingId!=='destroy');
   expect(names.some(n=>n.startsWith('controller-debris:'))).toBe(variant.endingId==='destroy');
   expect(s.objects.find(o=>o.name==='quarantined-relay').geometry.emission.every(x=>x===0)).toBe(true);
  });
 }
 it('rejects mismatched variants or missing canonical text',()=>{
  const o={endingId:'restore',variantId:'destroy',title:'[title]',text:'[text]',cost:'[cost]',future:'[future]'};
  expect(()=>createEndingStage(o)).toThrow();
  expect(()=>createEndingStage({...o,endingId:'destroy',text:''})).toThrow();
 });
});
