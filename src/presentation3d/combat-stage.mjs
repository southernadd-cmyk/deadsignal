// UI3D-01F: authoritative combat planning tableau and resolved replay.
// No simulation, invented combat events, input, narration or state mutation.
import {buildShip,starfield,MeshBuilder,rgb,combatEffectGeometry,INTERIOR_ROOMS} from './geometry.mjs';
import {createCombatScene} from './combat-replay.mjs';
const obj=(name,geometry,position,rotation=[0,0,0],scale=1)=>({name,geometry,position,rotation,scale});
const cam=(eye)=>({eye,target:[0,0,0],height:10.5});
const framing=()=>({wide:cam([0,8,26]),medium:cam([0,9,29]),narrow:cam([0,10,38])});
function marker(name,p){const m=new MeshBuilder();m.box([0,0,0],[.24,.13,.24],rgb(0x8caeb8),.6);return obj(name,m.result(),p);}
function beam(a,b){const v=b.map((x,i)=>x-a[i]),length=Math.hypot(...v);
 return obj('enemy-intent',combatEffectGeometry('beam',0xff6b5b),a.map((x,i)=>(x+b[i])/2),[0,-Math.atan2(v[2],v[0]),Math.asin(v[1]/length)],length);}
const roomPositions={engines:[-2,0,0],reactor:[-.85,0,0],weapons:[.4,0,-.75],bridge:[1.5,0,0],cargo:[-.7,0,.75],life_support:[.1,0,.75],shields:[.8,0,-.75],medbay:[.95,0,.75]};
function validateHealth(h){if(!h||!Number.isFinite(h.hull)||!Number.isFinite(h.hullMax)||!Number.isFinite(h.shield)||!Number.isFinite(h.shieldMax)||h.hullMax<=0||h.hull<0||h.hull>h.hullMax||h.shieldMax<0||h.shield<0||h.shield>h.shieldMax||!['active','destroyed','retreated'].includes(h.status))throw Error('Invalid combat health');}
export function createCombatPlanningStage({seed=2187,enemy,health,playerSystems=[],enemySystems=[],intent=null,cards={},labels={}}={}){
 if(!enemy?.id||!enemy?.archetype)throw Error('Actual enemy required');
 validateHealth(health?.player);validateHealth(health?.enemy);
 const objects=[],p=[-5.1,0,0],e=[5.1,0,0],allowed=new Set();
 for(const [side,ship,pos,systems] of [['player',{id:'wayfarer',archetype:'wayfarer'},p,playerSystems],['enemy',enemy,e,enemySystems]]){
  if(health[side].status!=='active')continue;
  objects.push(obj(side,buildShip({seed,...ship}),pos,[0,side==='enemy'?Math.PI:0,0],.94));allowed.add(side);
  if(health[side].shield>0){objects.push(obj(side+':shield',combatEffectGeometry('shield',0x69e5ff),pos,[0,0,0],2.1));allowed.add(side+':shield');}
  for(const id of new Set(systems)){if(!INTERIOR_ROOMS.includes(id))continue;const q=roomPositions[id];objects.push(marker(side+':'+id,[pos[0]+q[0]*(side==='enemy'?-1:1),.95,pos[2]+q[2]]));allowed.add(side+':'+id);}
 }
 // Enemy intent is supplied explicitly, never inferred from logs or attacks.
 if(intent&&allowed.has('enemy')&&allowed.has('player:'+intent.targetSystem)){
  const target=objects.find(o=>o.name==='player:'+intent.targetSystem);
  objects.push(beam([e[0]-1.5,.65,0],target.position));
 }
 const focusTargets={};
 for(const [card,target] of Object.entries(cards)){
  if(typeof labels[card]!=='string'||!labels[card].trim())continue;
  if(target==='both'&&allowed.has('player')&&allowed.has('enemy')){
   // Wide commitment focus keeps both hulls in view, with no invented target.
   const m=new MeshBuilder();m.box([0,0,0],[.06,.06,.06],rgb(0x263942));objects.push(obj('both:'+card,m.result(),[0,0,0]));
   focusTargets[card]={object:'both:'+card,label:labels[card],relatedObjects:['player','enemy'],ringScale:6.8};
  }else if(allowed.has(target))focusTargets[card]={object:target,label:labels[card]};
 }
 const cameras=framing();
 return {seed,mode:'combat',objects,stars:starfield(seed),camera:cameras.wide,framing:cameras,focusTargets,description:'',profile:{family:'Combat planning'},composition:'combat-planning',intent:intent?structuredClone(intent):null};
}
export function createCombatResolutionStage(options){
 const scene=createCombatScene(options);
 return {...scene,framing:framing(),focusTargets:{}};
}
