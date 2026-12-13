// Deterministic render-only camera fitting. Work in camera space with actual
// rotated vertices; never use decorative stars, hidden effects or distant scenery.
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const stageFov=aspect=>aspect<1.4?Math.min(65,33*1.6/aspect):33;
function rotate(v,[x,y,z]){
 const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
 return [c*e*v[0]-c*f*v[1]+d*v[2],(a*f+b*e*d)*v[0]+(a*e-b*f*d)*v[1]-b*c*v[2],(b*f-a*e*d)*v[0]+(b*e+a*f*d)*v[1]+a*c*v[2]];
}
export function framingObject(scene,o){
 if(scene.composition==='crew')return o.name.startsWith('crew:');
 if(scene.composition==='dock'&&o.name==='station-berth')return false;
 if(scene.jump)return o.name==='Wayfarer';
 if(scene.combat?.compiled)return o.name==='player'||o.name==='enemy';
 return !/^(distant planet|charted routes|streak |ui3d-focus-ring)/.test(o.name);
}
export function fitStageCamera(scene,base,width,height,frames=[],safe={left:.06,right:.94,top:.08,bottom:.92}){
 if(!scene||!base||!(width>0&&height>0))return base;
 const aspect=width/height,fov=stageFov(aspect),tan=Math.tan(fov*Math.PI/360);
 const back=norm(sub(base.eye,base.target)),right=norm(cross([0,1,0],back)),up=cross(back,right);
 if(Math.hypot(...right)<.5)return base;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],points=[];
 for(let i=0;i<scene.objects.length;i++){
  const o=scene.objects[i];if(!framingObject(scene,o))continue;
  const poses=[o,...frames.map(f=>f?.[i]).filter(Boolean)];
  for(const p of poses){
   if(!(p.scale>0)||!o.geometry?.positions?.length)continue;
   const a=o.geometry.positions;
   for(let j=0;j<a.length;j+=3){
    const v=add(mul(rotate([a[j],a[j+1],a[j+2]],p.rotation),p.scale),p.position),q=[dot(v,right),dot(v,up),dot(v,back)];
    points.push(q);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}
   }
  }
 }
 if(!points.length)return base;
 const center=lo.map((v,i)=>(v+hi[i])/2),sx=(safe.left+safe.right)/2,sy=(safe.top+safe.bottom)/2;
 const halfX=(safe.right-safe.left)*tan*aspect,halfY=(safe.bottom-safe.top)*tan;
 // Center the geometry in the safe rectangle. For off-center safe rectangles,
 // solve each projection inequality using the depth-dependent screen offset.
 const dx=(sx-.5)*2*tan*aspect,dy=(.5-sy)*2*tan;
 let distance=1;
 for(const q of points){
  const x=q[0]-center[0],y=q[1]-center[1],z=q[2]-center[2];
  distance=Math.max(distance,z+.4,z+Math.abs(x+dx*z)/halfX,z+Math.abs(y+dy*z)/halfY);
 }
 distance*=1.025;
 const centerWorld=add(add(mul(right,center[0]),mul(up,center[1])),mul(back,center[2]));
 const target=sub(sub(centerWorld,mul(right,dx*distance)),mul(up,dy*distance));
 return {...base,eye:add(target,mul(back,distance)),target};
}
