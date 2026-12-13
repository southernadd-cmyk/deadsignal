/** Standalone cinematic still composition; no UI, network or gameplay side effects.
 * Portraits are explicitly a roster montage, not evidence of physical attendance.
 */
import {createNarrativeScene,type SceneDescriptor,type Vec3} from '../presentation3d/index.mjs';
import {storyArtObjects,expeditionDetailObjects} from '../presentation3d/story-art.mjs';
import type {CinematicDescriptor,SetKind,ShotKind,ArtDirection} from './cinematic';

export interface PortraitLayer {
 id:string;name:string;portrait:string;status:'ok'|'down';injured:boolean;
 x:number;y:number;width:number;height:number;opacity:number;caption:string;
}
const stageFor:Record<SetKind,string>={
 departure:'drydock',courier:'courier',market:'market',clinic:'clinic',
 maintenance:'workshop',registry:'tribunal',mine:'mining',crossing:'checkpoint',
 archive:'archive',buoy:'beacon',controller:'relay',bridge:'bridge',
};
const outer=new Set(['drydock','courier','mining','checkpoint','beacon']);
const grades:Record<ArtDirection['palette'],{tint:Vec3;background:Vec3;accent:string}>={
 cold:{tint:[.82,.96,1.12],background:[.018,.032,.06],accent:'#8fcbe7'},
 amber:{tint:[1.13,.98,.78],background:[.045,.027,.017],accent:'#e9ba79'},
 neutral:{tint:[.98,1,1.02],background:[.025,.033,.043],accent:'#b9d0d8'},
 emergency:{tint:[1.12,.81,.76],background:[.055,.018,.022],accent:'#e88b77'},
};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function cameraFor(scene:SceneDescriptor,shot:ShotKind,exterior:boolean,seed:number):SceneDescriptor['camera']{
 const side=seed%2===0?1:-1;
 const presets:Record<ShotKind,{distance:number;rise:number;target:number}>={
 wide:{distance:1.05,rise:.80,target:0},
 tableau:{distance:.94,rise:.66,target:.35},
 portrait:{distance:.81,rise:.52,target:.65},
 detail:{distance:.72,rise:.45,target:.65},
 };
 const p=presets[shot],base=scene.camera;
 const target:Vec3=[0,exterior?0:p.target,0];
 return {eye:[side*Math.abs(base.eye[0])*.65,base.eye[1]*p.rise,base.eye[2]*p.distance],target,height:base.height*p.distance};
}
/** A maximum of three visual portraits, plus complete roster metadata. Injured and
 * incapacitated crew remain visible in the roster, never in an invented action pose. */
export function portraitLayers(d:CinematicDescriptor):PortraitLayer[]{
 const chosen=[...d.cast].sort((a,b)=>Number(a.status==='down')-Number(b.status==='down')).slice(0,3);
 const n=chosen.length;
 return chosen.map((c,i)=>{
  const width=n===1?.27:.22;
  return {id:c.id,name:c.name,portrait:c.portrait,status:c.status==='down'?'down':'ok',
   injured:c.injured,x:.04+i*(width+.015),y:.56,width,height:.40,
   opacity:c.status==='down'?.72:1,
   caption:c.name+(c.status==='down'?' · incapacitated':c.injured?' · injured':'')};
 });
}
export function composeCinematic(d:CinematicDescriptor){
 const stage=stageFor[d.art.set],grade=grades[d.art.palette];
 // No NPC or crew models are planted into locations without explicit attendance.
 // A checkpoint preset includes an unconfirmed patrol; use the neutral beacon
 // unless this beat actually has an active enemy.
 const safeStage=d.art.set==='crossing'?'beacon':stage;
 const scene=createNarrativeScene({seed:d.seed,stage:safeStage,title:d.art.motif,
  text:'Current expedition setting',cast:[]});
 const camera=cameraFor(scene,d.art.shot,outer.has(safeStage),d.seed);
 // Bake colour grading into detached vertex colours, consistently across all backends.
 // This is a palette treatment, not a new physically based lighting shader.
 const objects=[...scene.objects,...storyArtObjects(d),...expeditionDetailObjects(d)].map(o=>({...o,geometry:{...o.geometry,
  colors:o.geometry.colors.map((v,i)=>clamp(v*grade.tint[i%3]))}}));
 const graded:SceneDescriptor={...scene,objects,camera,composition:d.art.shot};
 return {scene:{...graded,background:[...grade.background] as Vec3},
  portraits:portraitLayers(d),roster:d.cast.map(c=>({id:c.id,name:c.name,status:c.status,injured:c.injured})),
  accent:grade.accent,caption:d.art.motif, key:d.key};
}
export type CinematicComposition=ReturnType<typeof composeCinematic>;
