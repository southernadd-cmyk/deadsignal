import {describe,it,expect,vi} from 'vitest';
import {createStageCore} from './stage.mjs';
import {createScene} from './geometry.mjs';
import {createJumpPreview,navigationPreset} from './navigation.mjs';
import {sampleJump} from './navigation.mjs';
function fixture(){
 const doc=new EventTarget();doc.hidden=false;
 const canvas=()=>Object.assign(new EventTarget(),{ownerDocument:doc,clientWidth:1280,clientHeight:800,style:{},cloneNode:canvas,replaceWith(){}});
 const records=[];
 const factory={name:'mock',create(c){const r={backend:'mock',setScene:vi.fn(),setCamera:vi.fn(),setTransforms:vi.fn(),draw:vi.fn(),dispose:vi.fn()};records.push(r);return r;}};
 return {canvas:canvas(),doc,records,factory};
}
describe('UI3D stage lifecycle',()=>{
 it('keeps source immutable, resolves and clears every supplied focus, applies contrast',()=>{
  const f=fixture(),s=createScene({seed:2187,mode:'ship'});s.focusTargets=Object.fromEntries(s.objects.map((o,i)=>['card-'+i,{object:o.name,label:o.name}]));const before=structuredClone(s);
  const st=createStageCore(f.canvas,{reducedMotion:true},[f.factory]);st.setScene(s);
  for(const id of Object.keys(s.focusTargets)){st.setFocus(id);expect(st.focus.cardId).toBe(id);expect(f.records[0].setScene.mock.lastCall[0].objects.at(-1).name).toBe('ui3d-focus-ring');}
  st.setFocus(null);expect(st.focus).toBeNull();expect(f.records[0].setScene.mock.lastCall[0].objects.length).toBe(s.objects.length);
  st.setHighContrast(true);expect(f.records[0].setScene.mock.lastCall[0].background).toEqual([0,0,0]);expect(s).toEqual(before);st.dispose();expect(f.records[0].dispose).toHaveBeenCalledTimes(1);
 });
 it('uses final jump frame with reduced motion',()=>{
  const f=fixture(),sector=navigationPreset(0),edge=sector.edges.find(e=>e.from===sector.current&&e.visible&&e.available);
  const s=createJumpPreview({seed:1,sector,to:edge.to});const st=createStageCore(f.canvas,{reducedMotion:true},[f.factory]);st.setScene(s);
  expect(f.records[0].setTransforms.mock.lastCall[0]).toEqual(sampleJump(s,s.jump.duration).transforms);st.dispose();
 });
 it('fails over on context loss, keeps focus and disposes across 100 scene transitions',()=>{
  const f=fixture(),s=createScene({seed:2,mode:'ship'});s.focusTargets={x:{object:s.objects[0].name,label:'[label]'}};
  const st=createStageCore(f.canvas,{reducedMotion:true},[f.factory,f.factory]);st.setScene(s);st.setFocus('x');
  f.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));expect(f.records.length).toBe(2);expect(st.focus.cardId).toBe('x');expect(f.records[0].dispose).toHaveBeenCalledTimes(1);
  for(let i=0;i<100;i++)st.setScene(s);st.dispose();st.dispose();expect(f.records[1].dispose).toHaveBeenCalledTimes(1);
 });
});
