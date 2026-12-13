// UI3D-01G: static, illustrative tableaux for the three resolved campaign endings.
import {MeshBuilder,rgb,buildShip,buildDebris,starfield,rng} from './geometry.mjs';
const variants=Object.freeze({restore_verified:'restore',restore_supervised:'restore',isolate_cooperative:'isolate',isolate_solitary:'isolate',destroy:'destroy'});
const obj=(name,geometry,position,rotation=[0,0,0],scale=1)=>({name,geometry,position,rotation,scale});
const cam=(eye)=>({eye,target:[0,0,0],height:10.5});
function relay(live){
 const m=new MeshBuilder(),steel=rgb(0x798b95),dark=rgb(0x2b414e);
 m.box([0,0,0],[.85,4,.85],dark);
 for(const y of [-1.5,-.5,.5,1.5])m.box([0,y,0],[1.4,.25,1.4],steel);
 for(const sign of [-1,1]){
  m.box([sign*1.3,.5,0],[2,.23,.25],steel);
  for(const z of [-.7,0,.7])m.box([sign*2.1,.5,z],[.6,.12,.62],rgb(0x3c596b));
 }
 m.box([0,2.2,0],[.22,.6,.22],steel);
 m.box([0,2.55,0],[.4,.22,.4],rgb(live?0x6be0cd:0x31404b),live?.85:0);
 return m.result();
}
function link(){
 const m=new MeshBuilder(),c=rgb(0x6be0cd);
 // One local test link, not the entire network being restored.
 for(let i=0;i<5;i++)m.box([-2.4+i*1.2,0,0],[.65,.035,.035],c,1);
 return m.result();
}
export function createEndingStage({seed=2187,endingId,variantId,title,text,cost,future}={}){
 if(!Object.hasOwn(variants,variantId)||variants[variantId]!==endingId)throw Error('Resolved canonical ending and matching variant required');
 for(const value of [title,text,cost,future])if(typeof value!=='string'||!value.trim())throw Error('Exact resolved ending strings required');
 const objects=[],r=rng(seed+':ending:'+endingId);
 objects.push(obj('wayfarer',buildShip({seed,id:'wayfarer',archetype:'wayfarer'}),[-4,-1,1],[0,-.2,0],.72));
 // The remote quarantined relay remains intact and disconnected in every ending.
 objects.push(obj('quarantined-relay',relay(false),[5,1,-5],[0,.25,.08],.85));
 if(endingId==='restore'){
  objects.push(obj('controller',relay(true),[-1,1,-2],[0,.15,0],1));
  objects.push(obj('local-test-terminal',relay(true),[3,1,-2],[0,.15,0],.50));
  objects.push(obj('local-test-link',link(),[1,1.1,-2],[0,0,0],.50));
 }else if(endingId==='isolate'){
  objects.push(obj('controller',relay(true),[1,1,-2],[0,.15,0],1));
  // Local operation retained; there is no link geometry.
 }else{
  for(let i=0;i<14;i++)objects.push(obj('controller-debris:'+i,buildDebris(seed+':ending:'+i),[1+(r()-.5)*4,(r()-.5)*3,-2+(r()-.5)*3],[r()*2,r()*2,r()*2],.2+r()*.45));
 }
 const framing={wide:cam([2,5,24]),medium:cam([2,6,27]),narrow:cam([2,8,34])};
 return {seed,mode:'station',objects,stars:starfield(seed),camera:framing.wide,framing,focusTargets:{},description:'',profile:{family:'Ending tableau'},composition:'ending-'+endingId,ending:{endingId,variantId,title,text,cost,future}};
}
