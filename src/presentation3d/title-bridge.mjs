// UI3D-01C. Pure render-only title and eight-room bridge descriptors.
import {MeshBuilder,rgb,buildShip,starfield,createScene,INTERIOR_ROOMS} from './geometry.mjs';
const obj=(name,geometry,position=[0,0,0],rotation=[0,0,0],scale=1)=>({name,geometry,position,rotation,scale});
function centered(o){
 const g=o.geometry,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<g.positions.length;i++){const a=i%3;lo[a]=Math.min(lo[a],g.positions[i]);hi[a]=Math.max(hi[a],g.positions[i]);}
 const center=lo.map((v,i)=>(v+hi[i])/2);
 return {...o,position:center,geometry:{...g,positions:g.positions.map((v,i)=>v-center[i%3])}};
}
const camera=(eye,target=[0,0,0])=>({eye,target,height:10.5});
function relay(){
 const m=new MeshBuilder(),steel=rgb(0x647984),dark=rgb(0x263941),trim=rgb(0x8f7751);
 m.box([0,0,0],[.65,4.1,.65],dark);
 for(let y of [-1.5,-.4,.7,1.8]){m.box([0,y,0],[1.35,.25,1.35],steel);m.box([0,y+.16,0],[.88,.10,.88],trim);}
 for(let sign of [-1,1]){
  m.box([sign*1.3,.5,0],[2.2,.20,.23],steel);
  m.box([sign*2.4,.5,0],[.3,.2,2.4],dark);
  for(let z of [-.75,0,.75])m.box([sign*2.4,.63,z],[.72,.07,.65],rgb(0x354d5e));
 }
 m.box([0,2.3,0],[.13,1,.13],steel);
 return m.result();
}
export function createTitleStage({seed=2187}={}){
 const objects=[obj('wayfarer',buildShip({seed,id:'wayfarer',archetype:'wayfarer'}),[-2.7,-.8,1],[0,-.28,0],.95),
 obj('dead-relay',relay(),[3,1,-3],[0,.3,.12],1)];
 const framing={wide:camera([6,5,25]),medium:camera([4,5,27]),narrow:camera([3,6,34])};
 return {seed,mode:'ship',objects,stars:starfield(seed),camera:framing.wide,framing,focusTargets:{},description:'',profile:{family:'Wayfarer and dead relay'},composition:'title',idleMotion:'title'};
}
export function sampleTitleIdle(scene,elapsed,{reducedMotion=false}={}){
 const t=reducedMotion?0:Math.max(0,Number.isFinite(elapsed)?elapsed:0)/1000;
 return scene.objects.map(o=>({position:o.position.map((v,i)=>v+(o.name==='wayfarer'&&i===1?.09*Math.sin(t*.16):0)),
 rotation:o.rotation.map((v,i)=>v+(o.name==='wayfarer'&&i===2?.009*Math.sin(t*.16):0)),scale:o.scale}));
}
function fitting(name,position,dimensions,color){
 const m=new MeshBuilder();m.box([0,0,0],dimensions,rgb(color));return obj(name,m.result(),position);
}
function mergeCrew(objects){
 const geometry={positions:[],normals:[],colors:[],emission:[],parts:0};
 for(const o of objects){for(const k of ['positions','normals','colors','emission'])for(const v of o.geometry[k])geometry[k].push(v);geometry.parts+=o.geometry.parts;}
 return centered(obj('crew-group',geometry));
}
export function createBridgeStage({seed=2187,state,roomCards={},labels={}}={}){
 if(!state?.ship?.systems||!INTERIOR_ROOMS.every(id=>state.ship.systems[id]))throw Error('Eight supplied room systems required');
 const scene=createScene({seed,mode:'interior',state});
 const crew=scene.objects.filter(o=>o.name.startsWith('crew:'));
 const objects=scene.objects.filter(o=>!o.name.startsWith('crew:')).map(centered);
 if(crew.length)objects.push(mergeCrew(crew));
 // Airlock is a fitting on the existing hull, not a ninth gameplay room.
 objects.push(fitting('airlock',[3.55,.14,2.93],[.85,.55,.26],0x778c96));
 const framing={wide:camera([2.4,15.1,12.9]),medium:camera([2.4,17,15]),narrow:camera([2,22,23])};
 const focusTargets={};
 function link(card,object){if(typeof labels[card]==='string'&&labels[card].trim()&&objects.some(o=>o.name===object))focusTargets[card]={object,label:labels[card]};}
 link('br-nav','bridge');link('br-ship','reactor');link('br-crew','crew-group');link('br-dock','airlock');
 for(const [card,room] of Object.entries(roomCards))if(INTERIOR_ROOMS.includes(room))link(card,room);
 // Existing interior labels carry textual integrity, fire and breach data;
 // never derive additional game state from the geometry.
 return {...scene,objects,camera:framing.wide,framing,focusTargets};
}
