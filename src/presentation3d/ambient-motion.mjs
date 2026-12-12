import {rng,combatEffectGeometry} from './geometry.mjs';
const tau=Math.PI*2;
function rotate(v,[x,y,z]){const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);return [c*e*v[0]-c*f*v[1]+d*v[2],(a*f+b*e*d)*v[0]+(a*e-b*f*d)*v[1]-b*c*v[2],(b*f-a*e*d)*v[0]+(b*e+a*f*d)*v[1]+a*c*v[2]]}
// Only opt-in free-view scenes. Never modify authored replay or navigation transforms.
export function createAmbientScene(scene){
 if(!['ship','station','abandoned','asteroids','derelict','mining','nebula','system'].includes(scene.mode))return scene;
 const objects=[...scene.objects],tracks=[],r=rng(`${scene.seed}:ambient11`),spark=combatEffectGeometry('spark',0x79dfff);
 for(const [i,o] of scene.objects.entries()){
  if(/^(rock |fragment |satellite rock |station$)/.test(o.name))tracks.push({kind:'drift',i,phase:r()*tau,rate:.06+r()*.12,amplitude:o.name==='station'?0:.12});
  for(const emitter of o.geometry.emitters??[]){for(let k=0;k<5&&objects.length-scene.objects.length<60;k++){
   const i=objects.length;objects.push({name:'exhaust particle',geometry:spark,position:[...o.position],rotation:[0,0,0],scale:0});tracks.push({kind:'exhaust',i,parent:o,emitter,phase:k/5,offset:r()*tau});
  }}
 }
 return {...scene,objects,ambient:{tracks}};
}
export function sampleAmbient(scene,seconds,{reducedMotion=false}={}){
 const t=Number.isFinite(seconds)?Math.max(0,seconds):0,poses=scene.objects.map(({position,rotation,scale})=>({position:[...position],rotation:[...rotation],scale}));
 if(reducedMotion)return poses;
 for(const a of scene.ambient?.tracks??[]){const p=poses[a.i];if(a.kind==='drift'){p.rotation[1]+=Math.sin(t*a.rate)*.45;p.position[1]+=Math.sin(t*a.rate+a.phase)*a.amplitude-Math.sin(a.phase)*a.amplitude;continue;}
  const u=(t*.65+a.phase)%1,e=a.emitter,o=a.parent,local=[e.position[0]-u*2.1,e.position[1]+Math.sin(a.offset)*u*.18,e.position[2]+Math.cos(a.offset)*u*.18];p.position=rotate(local,o.rotation).map((v,i)=>v*o.scale+o.position[i]);p.rotation=[...o.rotation];p.scale=e.radius*o.scale*(.12+.32*(1-u))*Math.sin(Math.PI*u);
 }
 return poses;
}

// Character gestures are presentation-only, anchored at the shoulder.
export function sampleCharacter(scene,seconds,{reducedMotion=false}={}){
 const t=Number.isFinite(seconds)?Math.max(0,seconds):0;
 return scene.objects.map(o=>{const rotation=[...o.rotation];if(!reducedMotion&&o.name.startsWith('limb:')){const [,id,side]=o.name.split(':');const phase=rng(`${scene.seed}:${id}`)()*tau;const envelope=Math.sin(Math.min(t,1)*Math.PI/2);rotation[0]+=envelope*(Number(side)===1?-.23-.19*Math.sin(t*2.2+phase):-.045*Math.sin(t*1.6+phase));rotation[2]+=envelope*.035*Math.sin(t*1.7+phase);}return {position:[...o.position],rotation,scale:o.scale};});
}
