import {describe,it,expect} from 'vitest';
import {fitStageCamera,stageFov} from './stage-framing.mjs';
const obj=(name,x,scale=1)=>({name,position:[x,0,0],rotation:[0,0,0],scale,geometry:{positions:[-1,-1,0,1,1,0,1,-1,0]}});
const base={eye:[0,0,100],target:[0,0,0],height:10};
describe('H3A geometry-aware framing',()=>{
 it('enlarges primary objects and ignores distant decoration',()=>{
  const s={objects:[obj('player',-3),obj('enemy',3),obj('distant planet',1000)]};
  const before=structuredClone(s),a=fitStageCamera(s,base,1920,700);
  expect(a.eye[2]).toBeLessThan(20);expect(a.target[0]).toBeCloseTo(0);expect(s).toEqual(before);
 });
 it('keeps both objects inside the safe bounds across aspect ratios',()=>{
  for(const [w,h] of [[1920,700],[390,400],[1280,220]]){
   const s={objects:[obj('player',-3),obj('enemy',3)]},safe={left:.1,right:.9,top:.23,bottom:.93};
   const c=fitStageCamera(s,base,w,h,[],safe),f=h/2/Math.tan(stageFov(w/h)*Math.PI/360);
   for(const o of s.objects)for(let i=0;i<o.geometry.positions.length;i+=3){
    const x=.5+(o.position[0]+o.geometry.positions[i]-c.eye[0])*f/c.eye[2]/w;
    const y=.5-(o.geometry.positions[i+1]-c.eye[1])*f/c.eye[2]/h;
    expect(x).toBeGreaterThanOrEqual(safe.left);expect(x).toBeLessThanOrEqual(safe.right);
    expect(y).toBeGreaterThanOrEqual(safe.top);expect(y).toBeLessThanOrEqual(safe.bottom);
   }
  }
 });
 it('handles empty geometry and includes sampled moving ship endpoints',()=>{
  expect(fitStageCamera({objects:[]},base,100,100)).toEqual(base);
  const o=obj('Wayfarer',0),s={jump:{},objects:[o,obj('streak 0',100)]};
  const a=fitStageCamera(s,base,1000,500,[[{...o,position:[6,0,0]}]]);
  expect(a.target[0]).toBeCloseTo(3);
 });
});
