// UI3D-01B: presentation-only stage. No game state, controls, audio or input.
import {createManagedRenderer} from './managed-renderer.mjs';
import {createThreeRenderer} from './three-renderer.mjs';
import {createWebGLRenderer} from './webgl-renderer.mjs';
import {createSoftwareRenderer} from './software-renderer.mjs';
import {combatEffectGeometry} from './geometry.mjs';
import {sampleCombat} from './combat-replay.mjs';
import {sampleJump} from './navigation.mjs';
import {sampleTitleIdle} from './title-bridge.mjs';
import {highContrastGeometry} from './stage-contrast.mjs';
import {fitStageCamera,stageFov} from './stage-framing.mjs';
const qualities=['Auto','High','Standard','Low'],breakpoints=['wide','medium','narrow'];
const copy=x=>structuredClone(x);
// Reduce only the decorative focus ring near viewport edges. The target mesh
// and command label remain unchanged. Test the real ring vertices in projection.
export function containedRingScale(geometry,position,scale,camera,w,h){
 if(!(scale>0)||!camera||!(w>0&&h>0))return 0;
 const fits=k=>{
  const a=geometry.positions;
  for(let i=0;i<a.length;i+=3){
   const p=project([position[0]+a[i]*k,position[1]+a[i+1]*k,position[2]+a[i+2]*k],camera,w,h);
   if(!p||p.x<.025||p.x>.975||p.y<.025||p.y>.975)return false;
  }return true;
 };
 if(fits(scale))return scale;
 let low=0,high=scale;
 for(let i=0;i<12;i++){const mid=(low+high)/2;if(fits(mid))low=mid;else high=mid;}
 return low;
}
const pose=o=>({position:o.position.slice(),rotation:o.rotation.slice(),scale:o.scale});
const duration=s=>s?.idleMotion==='title'?Infinity:s?.jump?.duration??s?.combat?.compiled?.duration??0;
const finalTime=s=>s?.idleMotion==='title'?0:duration(s);
const frame=(s,t)=>s.idleMotion==='title'?{transforms:sampleTitleIdle(s,t)}:s.jump?sampleJump(s,t):s.combat?.compiled?.beats?.length?sampleCombat(s,t):null;
const hostOf=c=>c.ownerDocument;
function ringFor(object,highContrast){
 let radius=0;
 const a=object.geometry.positions;
 for(let i=0;i<a.length;i+=3)radius=Math.max(radius,Math.hypot(a[i],a[i+1],a[i+2]));
 return {name:'ui3d-focus-ring',geometry:combatEffectGeometry('scan',highContrast?0xffff00:0xffd166),
 position:object.position.slice(),rotation:[0,0,0],scale:Math.max(.15,radius*Math.abs(object.scale)*.72)};
}
function stylize(s,q,hc){
 const result=copy(s);
 if(q==='Low')delete result.nebula;
 if(hc){
  delete result.nebula;result.background=[0,0,0];
  for(const o of result.objects)highContrastGeometry(o.geometry);
  result.stars.colors=result.stars.colors.map(()=>1);
 }
 return result;
}
function project(position,camera,w,h){
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>a.map(x=>x/(Math.hypot(...a)||1)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const back=norm(sub(camera.eye,camera.target)),right=norm(cross([0,1,0],back)),up=cross(back,right),v=sub(position,camera.eye),d=-dot(v,back);
 if(d<=.1||!w||!h)return null;
 const aspect=w/h,fov=stageFov(aspect),f=h/2/Math.tan(fov*Math.PI/360);
 return {x:.5+dot(v,right)*f/d/w,y:.5-dot(v,up)*f/d/h};
}
export function createStage(canvas,THREE,options={}){
 return createStageCore(canvas,options,[
 ...(THREE?[{name:'Three.js',create:c=>createThreeRenderer(THREE,c)}]:[]),
 {name:'WebGL2',create:createWebGLRenderer},{name:'Software',create:createSoftwareRenderer}
 ]);
}
// Factory injection supports deterministic lifecycle tests without a GPU.
export function createStageCore(canvas,options={},factories=[]){
 let quality=options.quality??'Auto',reduced=!!options.reducedMotion,hc=!!options.highContrast,bp='wide';
 if(!qualities.includes(quality))throw Error('Invalid quality');
 let source=null,shown=null,focus=null,ring=null,renderer=null,disposed=false,elapsed=0,raf=0,last=null,width=canvas.clientWidth,height=canvas.clientHeight;
 const doc=hostOf(canvas),win=doc?.defaultView;
 const notify=()=>options.onFocus?.(focusInfo());
 function fallback(){
  const c=renderer?.canvas??canvas;
  if(!c.style)return;
  const url=source?.staticFallback;
  // Only local packaged asset paths. Never fetch a remote image.
  c.style.backgroundImage=renderer?.backend==='Graphics offline'&&typeof url==='string'&&/^(?:\.?\.?\/)?[a-zA-Z0-9_./-]+\.png$/.test(url)?'url("'+url+'")':'';
  c.style.backgroundSize='contain';c.style.backgroundRepeat='no-repeat';c.style.backgroundPosition='center';
 }
 renderer=createManagedRenderer(canvas,factories,{onStatus:s=>{options.onStatus?.(s);}});
 let fitted=null;
 const camera=()=>fitted??source?.framing?.[bp]??source?.camera;
 function reframe(){
  if(!source)return;
  const base=source.framing?.[bp]??source.camera;
  // Stable framing across replay: sample bounded endpoints, not every animation frame.
  const times=source.jump?[0,source.jump.duration/2,source.jump.duration]:source.combat?.compiled?[0,source.combat.compiled.duration]:source.idleMotion==='title'?[0,10000,30000]:[];
  const frames=times.map(t=>frame(source,t)?.transforms).filter(Boolean);
  fitted=fitStageCamera(source,base,width,height,frames,options.safeArea);
 }
 function focusInfo(){
  const target=focus&&source?.focusTargets?.[focus];if(!target||!shown)return null;
  const index=source.objects.findIndex(o=>o.name===target.object);
  if(index<0)return null;
  const base=frame(source,elapsed)?.transforms?.[index]?.position??source.objects[index].position;
  const p=base.map((v,i)=>v+(target.offset?.[i]??0));
  return {cardId:focus,object:target.object,label:target.label,position:project(p,camera(),width,height)};
 }
 function transforms(){
  if(!source||!shown)return;
  const f=frame(source,elapsed);
  const ts=f?.transforms??source.objects.map(pose);
  const selected=focus&&source.focusTargets?.[focus];
  if(selected?.offset){const i=source.objects.findIndex(o=>o.name===selected.object);if(i>=0)ts[i]={...ts[i],position:ts[i].position.map((v,j)=>v+selected.offset[j])};}
  if(ring!==null){const i=source.objects.findIndex(o=>o.name===source.focusTargets[focus].object);const p=ts[i];ts.push({...pose(shown.objects[ring]),position:p.position.slice(),scale:containedRingScale(shown.objects[ring].geometry,p.position,p.scale>0?shown.objects[ring].scale*p.scale/(Math.abs(source.objects[i].scale)||1):0,camera(),width,height)});}
  renderer.setTransforms(ts);
  fallback();notify();
 }
 function rebuild(){
  if(!source||disposed)return;
  shown=stylize(source,quality,hc);ring=null;
  const target=focus&&source.focusTargets?.[focus],object=target&&shown.objects.find(o=>o.name===target.object);
  if(object){
   for(const name of target.relatedObjects??[]){const related=shown.objects.find(o=>o.name===name);if(!related)continue;const g=related.geometry;g.colors=g.colors.map((_,i)=>(hc?[1,1,0]:[1,.82,.4])[i%3]);g.emission=g.emission.map(()=>1);}
   ring=shown.objects.length;const marker=ringFor(object,hc);if(Number.isFinite(target.ringScale)&&target.ringScale>0)marker.scale=target.ringScale;shown.objects.push(marker);
  }
  renderer.setScene(shown);renderer.setCamera(camera(),false);transforms();
 }
 function stop(){if(raf&&win)win.cancelAnimationFrame(raf);raf=0;last=null;}
 function schedule(){if(!disposed&&!reduced&&elapsed<duration(source)&&!doc?.hidden&&win&&!raf)raf=win.requestAnimationFrame(tick);}
 function tick(now){raf=0;if(disposed||doc?.hidden||reduced)return;
  if(last===null)last=now;
  const delta=now-last;
  if(delta>=1000/30){elapsed=Math.min(duration(source),elapsed+Math.min(delta,100));last=now;transforms();}
  schedule();
 }
 function visibility(){stop();if(!doc?.hidden){transforms();schedule();}}
 doc?.addEventListener('visibilitychange',visibility);
 function setScene(s){if(disposed)return;stop();source=copy(s);focus=null;reframe();elapsed=reduced?finalTime(source):0;rebuild();schedule();}
 function setFocus(id){if(disposed)return;const next=typeof id==='string'&&source&&Object.hasOwn(source.focusTargets??{},id)&&source.objects.some(o=>o.name===source.focusTargets[id].object)?id:null;
  if(next===focus)return;focus=next;rebuild();}
 function setBreakpoint(v){if(!breakpoints.includes(v))throw Error('Invalid breakpoint');if(disposed)return;bp=v;if(source){reframe();renderer.setCamera(camera(),false);transforms();}}
 function setQuality(v){if(!qualities.includes(v))throw Error('Invalid quality');if(disposed||v===quality)return;quality=v;rebuild();}
 function setReducedMotion(v){if(disposed)return;reduced=!!v;stop();if(reduced)elapsed=finalTime(source);transforms();schedule();}
 function setHighContrast(v){if(disposed||hc===!!v)return;hc=!!v;rebuild();}
 function resize(w,h){if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)throw Error('Invalid stage size');if(disposed)return;width=w;height=h;const c=renderer.canvas;if(c.style){c.style.width=w+'px';c.style.height=h+'px';}if(source){reframe();renderer.setCamera(camera(),false);}transforms();}
 async function renderStatic(){
  if(disposed||!shown||!doc)throw Error('No stage to export');
  // Detached software canvas renders the same descriptor at 1600px, regardless
  // of GPU drawing-buffer preservation or current browser viewport.
  const c=doc.createElement('canvas'),h=Math.max(1,Math.round(1600*(height||900)/(width||1600)));
  Object.defineProperties(c,{clientWidth:{value:1600},clientHeight:{value:h}});
  const r=createSoftwareRenderer(c);
  try{const still=stylize(source,quality,hc);const f=frame(source,finalTime(source));r.setScene(still);r.setCamera(camera(),false);if(f)r.setTransforms(f.transforms);else r.draw();
   return await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG export failed')),'image/png'));
  }finally{r.dispose();}
 }
 return {setScene,setFocus,setBreakpoint,setQuality,setReducedMotion,setHighContrast,resize,renderStatic,
 get backend(){return renderer.backend},get canvas(){return renderer.canvas},get focus(){return focusInfo()},get elapsed(){return elapsed},
 dispose(){if(disposed)return;disposed=true;stop();doc?.removeEventListener('visibilitychange',visibility);renderer.dispose();source=shown=null;focus=null;ring=null;}};
}
