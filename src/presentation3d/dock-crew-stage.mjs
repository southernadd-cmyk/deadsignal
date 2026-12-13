// UI3D-01E: dock and crew presentation, no economy or roster mutations.
import {MeshBuilder,rgb,buildShip,buildStation,starfield} from './geometry.mjs';
import {createNarrativeScene} from './narrative.mjs';
const obj=(name,geometry,position=[0,0,0],rotation=[0,0,0],scale=1)=>({name,geometry,position,rotation,scale});
const camera=(eye,target)=>({eye,target,height:10.5});
const emptyStars=()=>({positions:[],colors:[],sizes:[]});
function box(name,position,size,colour){const m=new MeshBuilder();m.box([0,0,0],size,rgb(colour));return obj(name,m.result(),position);}
function crate(name,position,colour){const m=new MeshBuilder();m.box([0,0,0],[.85,.64,.72],rgb(colour));for(const x of [-.29,.29])m.box([x,0,0],[.10,.70,.78],rgb(0x263942));return obj(name,m.result(),position);}
function figure(seed,member,position){
 if(member.status==='dead')return null;
 // Reuse canonical character meshes; combine limbs into the same local object
 // so the focus movement carries the complete figure.
 const s=createNarrativeScene({seed,stage:'bridge',title:'[preview]',text:'[preview]',cast:[{id:member.id,status:'ok'}]});
 const parts=s.objects.filter(o=>o.name==='cast:'+member.id||o.name.startsWith('limb:'+member.id+':'));
 if(!parts.length)return null;
 const base=parts.find(o=>o.name==='cast:'+member.id).position;
 const g={positions:[],normals:[],colors:[],emission:[],parts:0};
 for(const p of parts){
  const a=p.rotation[2],c=Math.cos(a),v=Math.sin(a);
  for(let i=0;i<p.geometry.positions.length;i+=3){
   const [x,y,z]=p.geometry.positions.slice(i,i+3);
   g.positions.push(x*c-y*v+p.position[0]-base[0],x*v+y*c+p.position[1]-base[1]-.75,z+p.position[2]-base[2]);
   const [nx,ny,nz]=p.geometry.normals.slice(i,i+3);g.normals.push(nx*c-ny*v,nx*v+ny*c,nz);
  }
  for(const k of ['colors','emission'])for(const x of p.geometry[k])g[k].push(x);
  g.parts+=p.geometry.parts;
 }
 return obj('crew:'+member.id,g,position,member.status==='down'?[0,0,Math.PI/2]:[0,0,0]);
}
function links(objects,cards,labels,allowed,extra={}){
 const targets={};
 for(const [id,name] of Object.entries(cards)){
  if(allowed.has(name)&&typeof labels[id]==='string'&&labels[id].trim()&&objects.some(o=>o.name===name))targets[id]={object:name,label:labels[id],...extra};
 }
 return targets;
}
export function createDockStage({seed=2187,cards={},labels={},hireCandidate=null}={}){
 const objects=[
  obj('station-berth',buildStation(seed),[0,-1.5,-4],[0,.15,0],.72),
  obj('wayfarer',buildShip({seed,id:'wayfarer',archetype:'wayfarer'}),[-2,.1,1],[0,-.10,0],1),
  box('berth-platform',[1.2,-.55,1.6],[6.6,.36,3],0x536772),
  crate('fuel',[.6,.2,2.5],0xc89b58),crate('supplies',[2.0,.2,2.5],0x75b5a5),crate('parts',[3.4,.2,2.5],0x9db6d0),
  box('hull-plating',[-2,.25,2.4],[1.4,.3,.24],0x9aa8a9),
  box('airlock',[3.7,.35,.75],[.85,1.6,.3],0x758c94)
 ];
 for(const o of objects)if(['fuel','supplies','parts'].includes(o.name))o.scale=1.35;
 if(hireCandidate?.status==='ok'){const person=figure(seed,hireCandidate,[3.7,.4,1.3]);if(person)objects.push({...person,name:'hire-candidate'});}
 const framing={wide:camera([7,5,22],[0,0,0]),medium:camera([6,6,25],[0,0,0]),narrow:camera([4,8,31],[0,0,0])};
 const allowed=new Set(['fuel','supplies','parts','hull-plating','hire-candidate']);
 return {seed,mode:'station',objects,stars:starfield(seed),camera:framing.wide,framing,focusTargets:links(objects,cards,labels,allowed),description:'',profile:{family:'Dock berth'},composition:'dock'};
}
export function createCrewStage({seed=2187,crew,cards={},labels={}}={}){
 if(!Array.isArray(crew)||crew.length>12||new Set(crew.map(c=>c.id)).size!==crew.length)throw Error('Supply up to 12 distinct crew members');
 const living=crew.filter(c=>c.status!=='dead');
 const columns=Math.min(6,Math.max(1,living.length)),rows=Math.ceil(living.length/columns);
 const objects=[box('lineup-deck',[0,-.2,rows>1?-.1:1.2],[columns*1.85+.35,.35,rows>1?4.4:2.2],0x415763)];
 for(const [i,c] of living.entries()){
  const p=[(i%columns-(columns-1)/2)*1.65,c.status==='down'?.25:.75,i>=columns?-1.4:1.2];
  const o=figure(seed,c,p);if(o)objects.push(o);
 }
 const framing={wide:camera([0,3.5,17],[0,.55,0]),medium:camera([0,4,19],[0,.55,0]),narrow:camera([0,6,25],[0,.55,0])};
 const targets=Object.fromEntries(Object.entries(cards).map(([card,id])=>[card,'crew:'+id]));
 return {seed,mode:'narrative',objects,stars:emptyStars(),camera:framing.wide,framing,
 focusTargets:links(objects,targets,labels,new Set(living.map(c=>'crew:'+c.id)),{offset:[0,0,.65]}),
 description:'',profile:{family:'Crew lineup'},composition:'crew'};
}
