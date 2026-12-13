// UI3D-01D: render-only adapters for chart, jump and narrative sets.
import {createNavigationScene,createJumpPreview} from './navigation.mjs';
import {MeshBuilder,rgb} from './geometry.mjs';
import {createNarrativeScene} from './narrative.mjs';
const framing=(camera,factors)=>Object.fromEntries(['wide','medium','narrow'].map((key,i)=>[key,{...camera,eye:camera.eye.map((v,j)=>camera.target[j]+(v-camera.target[j])*factors[i])}]));
export function createNavigationStage({seed=2187,sector,routeCards={},labels={}}={}){
 const scene=createNavigationScene({seed,sector});
 // Enlarge known contact markers; blocked routes have a shape cue as well as colour.
 for(const o of scene.objects){
  if(o.name.startsWith('marker:'))o.scale*=1.55;
  if(o.name.startsWith('contact:'))o.scale*=1.3;
 }
 for(const r of scene.navigation.routes.filter(r=>!r.available)){
  const marker=scene.objects.find(o=>o.name==='marker:'+r.id);if(!marker)continue;
  const mesh=new MeshBuilder();
  // Two crossed solid bars, above the chart plane.
  mesh.box([0,0,0],[.96,.09,.16],rgb(0xff6b5b),1);
  const a=mesh.result(),g={positions:[],normals:[],colors:[],emission:[],parts:0};
  for(const sign of [-1,1]){
   const c=Math.cos(sign*Math.PI/4),s=Math.sin(sign*Math.PI/4);
   for(const key of ['positions','normals'])for(let i=0;i<a[key].length;i+=3){const [x,y,z]=a[key].slice(i,i+3);g[key].push(x*c+z*s,y,-x*s+z*c);}
   g.colors.push(...a.colors);g.emission.push(...a.emission);g.parts+=a.parts;
  }
  scene.objects.push({name:'blocked:'+r.id,geometry:g,position:[marker.position[0],.9,marker.position[2]],rotation:[0,0,0],scale:1});
 }
 const focusTargets={};
 for(const [card,destination] of Object.entries(routeCards)){
  if(!scene.navigation.routes.some(r=>r.id===destination)||typeof labels[card]!=='string'||!labels[card].trim())continue;
  const object='marker:'+destination,route='route:'+scene.navigation.current+'>'+destination;
  if(scene.objects.some(o=>o.name===object)&&scene.objects.some(o=>o.name===route))focusTargets[card]={object,label:labels[card],relatedObjects:[route]};
 }
 return {...scene,framing:framing(scene.camera,[1,1.12,1.45]),focusTargets};
}
export function createJumpStage(options){
 const scene=createJumpPreview(options);
 return {...scene,framing:framing(scene.camera,[1,1.12,1.35]),focusTargets:{}};
}
export function createEncounterStage({choiceTargets={},labels={},...options}={}){
 const scene=createNarrativeScene(options),focusTargets={};
 // The game explicitly supplies object names only where the content names
 // that object. No text parsing, inferred choices or invented cast.
 for(const [card,object] of Object.entries(choiceTargets)){
  if(typeof labels[card]==='string'&&labels[card].trim()&&scene.objects.some(o=>o.name===object))focusTargets[card]={object,label:labels[card]};
 }
 return {...scene,framing:framing(scene.camera,[1,1.12,1.4]),focusTargets};
}
