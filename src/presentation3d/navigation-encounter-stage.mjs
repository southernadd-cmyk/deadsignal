// UI3D-01D: render-only adapters for chart, jump and narrative sets.
import {createNavigationScene,createJumpPreview} from './navigation.mjs';
import {createNarrativeScene} from './narrative.mjs';
const framing=(camera,factors)=>Object.fromEntries(['wide','medium','narrow'].map((key,i)=>[key,{...camera,eye:camera.eye.map((v,j)=>camera.target[j]+(v-camera.target[j])*factors[i])}]));
export function createNavigationStage({seed=2187,sector,routeCards={},labels={}}={}){
 const scene=createNavigationScene({seed,sector});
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
