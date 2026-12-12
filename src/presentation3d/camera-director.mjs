// Presentation only. All camera tracks use explicit authored shot IDs, never dialogue text.
import {MeshBuilder,rgb,buildShip,buildCelestial,buildNebula,starfield} from './geometry.mjs';
const clamp=(v)=>Math.max(0,Math.min(1,v)),ease=p=>p*p*(3-2*p),mix=(a,b,p)=>a.map((v,i)=>v+(b[i]-v)*p),add=(a,b)=>a.map((v,i)=>v+b[i]);
const camera=(eye,target)=>({eye,target,height:10.5});
const pose=o=>({position:[...o.position],rotation:[...o.rotation],scale:o.scale});
const track=(id,label,duration,keys)=>({id,label,duration,keys});
const key=(at,eye,target)=>({at,eye,target});
export const CAMERA_SHOTS=['establish','flyby','console','signal','portrait','dock','departure'];
export function createCameraTrack(scene,id,speakerId){
 const cast=scene.objects.find(o=>o.name==='cast:'+speakerId),c=cast?.position;
 if(id==='portrait'&&!c)throw Error('Portrait subject not present');
 switch(id){
 case 'portrait':{const target=add(c,[0,1.13,0]);return track(id,'Character close-up',2400,[key(0,add(c,[1.1,2.1,5.6]),target),key(1,add(c,[.48,1.75,4.05]),target)]);}
 case 'console':return track(id,'Dormant relay · slow push',2600,[key(0,[4.4,4.0,12],[0,1.1,-.8]),key(1,[1.7,2.6,7.2],[0,1.22,-.9])]);
 case 'signal':return track(id,'Signal scope · close inspection',2600,[key(0,[2.6,3.1,10],[0,1.7,-2.2]),key(1,[.3,2.2,4.7],[0,1.85,-2.2])]);
 case 'establish':return track(id,'Wide establishing shot',3200,[key(0,[-5,5.2,22],[0,0,0]),key(1,[3.5,3.7,18],[0,0,0])]);
 case 'flyby':return track(id,'Wayfarer · exterior flyby',4200,[key(0,[-11,5.0,14],[0,0,0]),key(.5,[0,3.0,13],[0,0,0]),key(1,[10,3.7,12],[0,0,0])]);
 case 'dock':return track(id,'Approach and berth alignment',5400,[key(0,[-2,7,24],[-3,0,0]),key(1,[5,5,19],[2,0,0])]);
 case 'departure':return track(id,'Undocking and departure',5400,[key(0,[5,5,19],[2,0,0]),key(1,[-2,7,24],[-3,0,0])]);
 default:throw Error('Unknown camera shot');}
}
export function sampleCamera(track,time,{reducedMotion=false}={}){
 if(!track||!Number.isFinite(track.duration)||track.duration<=0||track.keys.length<2)throw Error('Invalid camera track');
 const t=reducedMotion?1:clamp((Number.isFinite(time)?time:0)/track.duration),i=track.keys.findIndex((k,j)=>j>0&&t<=k.at),b=track.keys[i<1?track.keys.length-1:i],a=track.keys[i<1?track.keys.length-2:i-1],p=ease(clamp((t-a.at)/(b.at-a.at)));
 return {camera:camera(mix(a.eye,b.eye,p),mix(a.target,b.target,p)),progress:t,finished:t===1,label:track.label};
}
// Explicit sample mapping; production adapter supplies a shot ID for each resolved beat.
const opening=['console','establish','flyby','signal','portrait','portrait'];
export function narrativeCameraTrack(scene){const c=scene.narrative?.cinematic;if(!c)return null;const id=c.recordId==='n01_n01_opening_main_01'?opening[c.beatIndex]:scene.objects.some(o=>o.name==='cast:'+c.speakerId)?'portrait':null;return id?createCameraTrack(scene,id,c.speakerId):null;}
export function createCameraDemo({seed=2187,shot='flyby'}={}){
 if(!['flyby','dock','departure'].includes(shot))throw Error('Unknown demo shot');
 const objects=[],push=(name,geometry,position,scale=1,rotation=[0,0,0])=>objects.push({name,geometry,position,scale,rotation});
 push('wayfarer',buildShip({seed,id:'wayfarer',archetype:'wayfarer'}),[shot==='flyby'?0:-8,0,0],1);
 if(shot!=='flyby'){
 // Open-sided berth, fixed clearance; ship moves along +X without crossing structural posts.
 const m=new MeshBuilder(),steel=rgb(0x718991),dark=rgb(0x293d46),amber=rgb(0xe2b15a),teal=rgb(0x77e5d7),box=(p,s,c,e=0)=>m.box(p,s,c,e);
 for(let x of [1,4,7]){for(let z of [-3.6,3.6]){box([x,1,z],[.35,4.4,.45],steel);box([x,-1.1,z],[.7,.45,.75],dark);box([x,3.0,z],[.6,.32,.65],amber);box([x,2.8,z*.93],[.18,.14,.16],teal,.8);}box([x,3.28,0],[.38,.35,7.7],steel);}
 for(let z of [-3.6,3.6]){box([4,-1.2,z],[7.9,.45,.55],dark);box([4,3.28,z],[7.9,.25,.3],steel);for(let x=-.1;x<8;x+=.8)box([x,-.93,z],[.35,.07,.44],amber,.3);}
 box([8,-.5,0],[.45,2.5,7.5],steel);for(let z of [-2,0,2])box([7.74,.0,z],[.08,.9,.9],dark);box([8.5,1.0,-3.8],[2.2,3.4,2.1],dark);for(let y of [.6,1.1,1.6])box([7.37,y,-3.8],[.05,.18,1.4],teal,.7);
 push('docking gantry',m.result(),[0,0,0]);
 }else push('distant planet',buildCelestial({seed,id:'flyby-horizon',kind:'gas',radius:4.7,detail:3}),[-8,-4,-14]);
 const scene={seed,mode:'camera',objects,stars:starfield(seed,1700),nebula:buildNebula(`${seed}:camera`),camera:camera([0,4,19],[0,0,0]),description:shot==='flyby'?'Exterior tracking pass':'Open service berth · visual demonstration only',profile:{family:'Cinematic optics'},composition:shot};scene.cameraTrack=createCameraTrack(scene,shot);return scene;
}
export function sampleCameraDemo(scene,time,options={}){
 const frame=sampleCamera(scene.cameraTrack,time,options),p=ease(frame.progress),transforms=scene.objects.map(pose),ship=transforms[0];
 if(scene.composition==='dock'||scene.composition==='departure'){const t=scene.composition==='dock'?p:1-p;ship.position=[-8+11*t,0,0];}
 return {...frame,transforms};
}
// Combat follows only resolved events. Ease fully back to the same wide pose
// at every beat boundary, with bounded framing for both small and large screens.
export function sampleCombatCamera(scene,frame,{reducedMotion=false}={}){
 const base=scene.camera,beat=scene.combat.compiled.beats[frame.index];
 const wide=()=>camera([...base.eye],[...base.target]);
 if(reducedMotion||frame.finished||!beat)return wide();
 const p=clamp((frame.time-beat.start)/beat.duration);
 if(p===0||p===1)return wide(); // exact continuity, including +0, at every beat boundary
 const weight=Math.sin(Math.PI*p)**2;
 // Retreating ships leave camera view by design; do not chase them into the void.
 if(beat.kind==='retreat'||beat.kind==='message')return wide();
 const slots=scene.combat.slots;
 const at=side=>frame.transforms[slots[side]]?.position??scene.objects[slots[side]]?.position??[0,0,0];
 const close=['scan','brace','repair','recharge','destroy','evade','interrupt'].includes(beat.kind);
 const shot=beat.kind==='shot',actor=at(beat.actor),victim=at(beat.actor==='player'?'enemy':'player');
 // Start at the firing vessel; shift attention towards the target only after
 // a projectile is under way. A real miss gets framing, never impact shake.
 const handoff=shot?ease(clamp((p-.38)/.34)):0;
 const focus=shot?mix(actor,victim,handoff):actor;
 const target=[focus[0]*(shot?.18:.23)*weight,focus[1]*.12*weight,focus[2]*.14*weight];
 const eye=[base.eye[0]+focus[0]*(shot?.09:.13)*weight,
   base.eye[1]-(close?1.25:.30)*weight,
   base.eye[2]-(shot?1.35:1.85)*weight];
 const struck=beat.actor==='player'?'enemy':'player';
 const damaged=shot&&beat.outcome!=='miss'&&
   (beat.after[struck].hull<beat.before[struck].hull||beat.after[struck].shield<beat.before[struck].shield);
 if(damaged&&p>=beat.impact){
   const k=(p-beat.impact)/(1-beat.impact),envelope=Math.sin(Math.PI*k)**2*Math.exp(-3.2*k);
   eye[0]+=Math.sin(k*22)*.09*envelope;eye[1]+=Math.sin(k*15)*.065*envelope;
 }
 // Protect field of view, focus overlays, and unusual seeded ship positions.
 eye[0]=Math.max(base.eye[0]-1.1,Math.min(base.eye[0]+1.1,eye[0]));
 eye[1]=Math.max(base.eye[1]-1.6,Math.min(base.eye[1]+1.6,eye[1]));
 eye[2]=Math.max(base.eye[2]-2.1,Math.min(base.eye[2]+2.1,eye[2]));
 target[0]=Math.max(-1.4,Math.min(1.4,target[0]));
 target[1]=Math.max(-.5,Math.min(.5,target[1]));
 target[2]=Math.max(-.5,Math.min(.5,target[2]));
 return camera(eye,target);
}
