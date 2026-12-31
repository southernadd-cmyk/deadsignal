import {describe,it,expect} from 'vitest';
import {containedRingScale} from './stage.mjs';
describe('H3E ring containment',()=>{
 const geometry={positions:[-1,0,0,1,0,0,0,1,0,0,-1,0]},camera={eye:[0,0,10],target:[0,0,0],height:10};
 it('preserves a ring that fits',()=>expect(containedRingScale(geometry,[0,0,0],1,camera,1000,500)).toBe(1));
 it('reduces an oversized ring near the edge',()=>{
  const s=containedRingScale(geometry,[4.5,0,0],2,camera,1000,500);
  expect(s).toBeGreaterThan(0);expect(s).toBeLessThan(2);
 });
 it('hides a ring whose center is out of frame',()=>expect(containedRingScale(geometry,[20,0,0],1,camera,1000,500)).toBe(0));
});
