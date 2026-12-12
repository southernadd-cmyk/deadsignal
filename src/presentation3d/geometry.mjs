// DEAD SIGNAL 3D01–03: pure, deterministic render-only geometry. No gameplay RNG.
export const VERSION = 'ds3d-8';
const BASE_VERSION = 'ds3d-2';
export function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0}
export function rng(seed){let a=hash(seed);return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>mul(a,1/(Math.hypot(...a)||1));
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
export function rgb(h){return [16,8,0].map(n=>((h>>n)&255)/255)}
const C={steel:rgb(0x72818a),dark:rgb(0x2d424c),light:rgb(0xb0b6ac),amber:rgb(0xdf9a3f),teal:rgb(0x51ddcd),black:rgb(0x13242f),red:rgb(0xd65c4f),cream:rgb(0xd3cbbb),blue:rgb(0x759db9)};
export class MeshBuilder{
 constructor(){this.positions=[];this.normals=[];this.colors=[];this.emission=[];this.parts=0;}
 tri(a,b,c,col,emit=0,ns=null){let n=norm(cross(sub(b,a),sub(c,a)));if(Math.hypot(...n)<0.5)return;for(let i=0;i<3;i++){this.positions.push(...[a,b,c][i]);this.normals.push(...(ns?ns[i]:n));this.colors.push(...col);this.emission.push(emit)}}
 quad(a,b,c,d,col,em=0){this.tri(a,b,c,col,em);this.tri(a,c,d,col,em)}
 // cross sections along X; octagonal bevels retain legible, mechanical silhouettes
 hull(x0,x1,w0,h0,w1,h1,center,col,bevel=.2,capStart=true,capEnd=true){this.parts++;const ring=(x,w,h)=>[[h*(1-bevel),w],[h,w*(1-bevel)],[h,-w*(1-bevel)],[h*(1-bevel),-w],[-h*(1-bevel),-w],[-h,-w*(1-bevel)],[-h,w*(1-bevel)],[-h*(1-bevel),w]].map(([y,z])=>add([x,y,z],center));const a=ring(x0,w0,h0),b=ring(x1,w1,h1);for(let i=0;i<8;i++){let j=(i+1)%8;this.quad(a[j],a[i],b[i],b[j],col);if(capStart)this.tri(add([x0,0,0],center),a[i],a[j],col);if(capEnd)this.tri(add([x1,0,0],center),b[j],b[i],col)}}
 box(c,size,col,em=0){this.parts++;let [x,y,z]=size.map(v=>v/2);let p=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]].map(v=>add(v,c));for(let f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]])this.quad(...f.map(i=>p[i]),col,em)}
 prism(points,y0,y1,col){this.parts++;let a=points.map(([x,z])=>[x,y0,z]),b=points.map(([x,z])=>[x,y1,z]);for(let i=1;i<a.length-1;i++){this.tri(a[0],a[i],a[i+1],col);this.tri(b[0],b[i+1],b[i],col)}for(let i=0;i<a.length;i++){let j=(i+1)%a.length;this.quad(a[i],b[i],b[j],a[j],col)}}
 cylinder(x0,x1,y,z,r0,r1,col,em=0,segments=12){this.parts++;let a=[],b=[];for(let i=0;i<segments;i++){let t=i/segments*Math.PI*2;a.push([x0,y+Math.cos(t)*r0,z+Math.sin(t)*r0]);b.push([x1,y+Math.cos(t)*r1,z+Math.sin(t)*r1])}for(let i=0;i<segments;i++){let j=(i+1)%segments;this.quad(a[i],a[j],b[j],b[i],col,em);this.tri([x0,y,z],a[j],a[i],col,em);this.tri([x1,y,z],b[i],b[j],col,em)}}
 result(){return {positions:this.positions,normals:this.normals,colors:this.colors,emission:this.emission,parts:this.parts}}
}
const archetypes={wayfarer:{length:7,width:1.15,height:.65,accent:C.amber,base:C.steel},raider:{length:5.6,width:.72,height:.5,accent:C.red,base:C.dark},drone:{length:3.4,width:1.05,height:.55,accent:C.teal,base:C.light},interceptor:{length:7,width:.54,height:.48,accent:C.blue,base:C.steel},salvager:{length:6.1,width:1.45,height:.85,accent:C.amber,base:C.cream},sentinel:{length:5.7,width:1.35,height:.8,accent:rgb(0x917ac5),base:rgb(0x535d73)}};
function legacyShip({seed=1,id='wayfarer',archetype='wayfarer'}={}){
 let p=archetypes[archetype];if(!p)throw Error('Unknown ship archetype');const r=rng(`${BASE_VERSION}:${seed}:${id}:ship`),m=new MeshBuilder(),l=p.length*(.91+r()*.18),w=p.width*(.9+r()*.2),h=p.height,base=p.base,accent=p.accent,detail=mix(base,C.dark,.42),front=l*.52,back=-l*.48;
 m.hull(back,back+l*.26,w*.9,h*.9,w,h,[0,0,0],detail);m.hull(back+l*.26,front-l*.24,w,h,w*.86,h*.78,[0,0,0],base);m.hull(front-l*.24,front,w*.86,h*.78,w*.19,h*.38,[0,0,0],base);
 // segmented dorsal bridge and window strip
 m.hull(front-l*.40,front-l*.14,w*.54,h*.27,w*.36,h*.20,[0,h*.81,0],C.dark);m.hull(front-l*.28,front-l*.16,w*.43,h*.16,w*.32,h*.10,[0,h*.98,0],C.black);for(let i=-2;i<=2;i++)m.box([front-l*.195,h*1.07,i*w*.13],[l*.035,.025,w*.075],C.teal,.72);
 // individual spaced armor plates, structural seams, hazard strips, navigation lights
 for(let i=0;i<5;i++){let x=back+l*(.12+i*.125);for(let side of [-1,1]){let z=side*w*.68;m.hull(x,x+l*.091,w*.22,.09,w*.22,.09,[0,h*.9,z],mix(base,C.light,.15+r()*.3));m.box([x+l*.05,h*.99,z],[l*.022,.035,w*.32],i===0||i===3?accent:C.dark);m.box([x+l*.03,.05,side*w*.94],[l*.041,.1,.08],i%2?C.dark:accent)}}
 // distinctive classes: two-sided wings/pods or massive cargo shoulders
 for(let side of [-1,1]){
  let z=side*w;
  if(archetype==='interceptor'||archetype==='raider'){
   let spread=w*(archetype==='interceptor'?3.05:2.6);m.prism([[front-l*.33,z],[back+l*.03,side*spread],[back-l*.055,side*spread*.83],[back+l*.17,z]],-.13,.12,base);m.hull(back-l*.08,back+l*.30,.29,.24,.13,.15,[0,.03,side*spread*.83],detail);m.box([back+l*.04,.16,side*spread*.8],[l*.13,.04,.17],accent);
  }else if(archetype==='drone'){
   m.box([0,0,z*1.4],[l*.47,.24,w*1.1],C.dark);m.hull(back+l*.08,front-l*.11,w*.43,h*.55,w*.43,h*.4,[0,.05,z*1.75],base);m.box([.2,h*.65,z*1.75],[.24,.18,.3],accent,.22);
  }else if(archetype==='sentinel'){
   let span=side*w*1.65;m.prism([[front-l*.17,z*.7],[front-l*.34,span],[back+l*.1,span],[back+l*.03,z]],-.26,.25,base);m.hull(back+l*.04,front-l*.23,w*.43,h*.55,w*.32,h*.4,[0,.2,span],detail);m.box([back+l*.29,.7,span],[l*.35,.12,.20],accent);m.cylinder(front-l*.25,front-l*.05,.19,span,.17,.13,C.black);
  }else{
   for(let i=0;i<(archetype==='salvager'?3:2);i++){let x=back+l*(.18+i*.21);m.hull(x,x+l*.17,w*.43,h*.63,w*.43,h*.63,[0,.04,side*w*1.28],i%2?detail:base);m.box([x+l*.08,h*.69,side*w*1.28],[l*.12,.07,w*.65],accent);for(let k=0;k<3;k++)m.box([x+l*(.03+k*.04),h*.76,side*w*1.28],[.05,.045,w*.57],C.dark)}
  }
  let ez=side*w*.68,er=archetype==='wayfarer'||archetype==='salvager'?.39:.28;m.cylinder(back-.23,back+l*.14,0,ez,er*1.13,er,detail);m.cylinder(back-.31,back-.17,0,ez,er*.88,er*.88,C.black);m.cylinder(back-.33,back-.30,0,ez,er*.64,er*.64,C.teal,.95);m.cylinder(back-.56,back-.33,0,ez,er*.28,er*.54,C.teal,.8);
  // turret mount and forward barrel
  m.box([front-l*.40,h*.91,z*.79],[.38,.21,.33],detail);m.cylinder(front-l*.40,front-l*.23,h*1.02,z*.79,.075,.065,C.black);m.box([front-l*.29,h*1.025,z*.79],[.06,.14,.14],accent);m.box([front-l*.14,.07,side*w*.62],[.15,.12,.12],side<0?C.red:C.teal,.95);
 }
 // spine, exhaust louvers and antenna; seed affects modules without changing class identity
 for(let i=0;i<4+Math.floor(r()*4);i++){let x=back+l*(.13+i*.055);m.box([x,h*1.02,0],[.10,.16,w*.68],C.dark);}
 m.box([back+l*.35,h*1.16,0],[.3,.26,.42],base);m.box([back+l*.35,h*1.41,0],[.055,.47,.055],C.light);m.box([back+l*.35,h*1.63,0],[.22,.06,.22],C.teal,.75);
 return {...m.result(),emitters:[-1,1].map(side=>({position:[back-.56,0,side*w*.68],radius:archetype==='wayfarer'||archetype==='salvager'?.39:.28}))};
}
// Geodesic celestial geometry. Seeded continuous directional noise; no texture downloads.
const GOLD=(1+Math.sqrt(5))/2;
let icoV=[[-1,GOLD,0],[1,GOLD,0],[-1,-GOLD,0],[1,-GOLD,0],[0,-1,GOLD],[0,1,GOLD],[0,-1,-GOLD],[0,1,-GOLD],[GOLD,0,-1],[GOLD,0,1],[-GOLD,0,-1],[-GOLD,0,1]].map(norm);
let icoF=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
function faces(level){let f=icoF.map(t=>t.map(i=>icoV[i]));for(let i=0;i<level;i++)f=f.flatMap(([a,b,c])=>{let ab=norm(add(a,b)),bc=norm(add(b,c)),ca=norm(add(c,a));return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]]});return f}
export function starfield(seed,count=1800){const r=rng(`${BASE_VERSION}:${seed}:stars`);let positions=[],colors=[],sizes=[];for(let i=0;i<count;i++){let a=r()*Math.PI*2,z=r()*2-1,h=Math.sqrt(1-z*z),d=80+r()*65;positions.push(Math.cos(a)*h*d,z*d,Math.sin(a)*h*d);const t=r();colors.push(...mix(rgb(0x879bb4),rgb(0xffe7c1),t).map(x=>x*(.45+r()*.55)));sizes.push(r()<.045?2.3:1.15)}return{positions,colors,sizes}}
// Macro choices are made before construction. Numeric adjacent seeds cycle the role-specific
// silhouette pool; string seeds choose by hash. Independent substreams prevent incidental
// changes in surface detailing from changing structural identity.
const pick=(a,r)=>a[Math.floor(r()*a.length)], clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const macro=(seed,id,pool)=>pool[((typeof seed==='number'&&Number.isSafeInteger(seed)?Math.abs(seed):hash(seed))+hash(id))%pool.length];
const pools={wayfarer:['salvage tug'],raider:['hammerhead','asymmetric cutter','razorwing','armoured brick','forked corsair'],drone:['ring frame','tri-prong','disc probe','twin hull','spine'],interceptor:['needle','razorwing','forked corsair','tri-prong','twin hull'],salvager:['cargo barge','spine','twin hull','asymmetric cutter','armoured brick'],sentinel:['ring frame','hammerhead','armoured brick','disc probe','tri-prong']};
const palettes={wayfarer:[[0x788a8f,0xd79a44],[0x687e85,0xd6aa56],[0x9caaa1,0xb97734]],raider:[[0x514c53,0xe56b47],[0x796857,0xf2b24e],[0x555c64,0xb72d49],[0x8b897c,0x85463a]],drone:[[0xa3b3ad,0x4bcbb8],[0x485e73,0x8eaff5],[0x6c626b,0xd1a8e8]],interceptor:[[0x7593b0,0xbedbe0],[0x596c84,0xdeaa4c],[0x9a9fa5,0x5793c6]],salvager:[[0xa29b79,0xda873b],[0x647b71,0xc3c67d],[0x837167,0xeca86a],[0x8f9c9a,0xb95739]],sentinel:[[0x5d6078,0xb49ae7],[0x394f65,0x6acbc5],[0x818b9b,0x728ae0]]};
export function shipProfile({seed=2187,id='wayfarer',archetype='wayfarer'}={}){if(!pools[archetype])throw Error('Unknown ship archetype');const r=rng(`${BASE_VERSION}:${seed}:${id}:identity`);return {family:macro(seed,id,pools[archetype]),palette:pick(palettes[archetype],r),condition:macro(seed,id+':condition',archetype==='wayfarer'?['maintained','patched','weathered']:['maintained','patched','weathered','battle-scarred']),asymmetry:archetype==='raider'||archetype==='salvager'?r()*.7:r()*.2,auxThrusters:Math.floor(r()*3)}}
// An octagonal ring in the XZ plane, with rectangular cross-section.
function frameRing(m,c,rx,rz,thick,h,col,segments=12){for(let i=0;i<segments;i++){let a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;let p=(t,k,y)=>add(c,[Math.cos(t)*(rx-k),y,Math.sin(t)*(rz-k)]);let q=[p(a,0,-h),p(b,0,-h),p(b,thick,-h),p(a,thick,-h),p(a,0,h),p(b,0,h),p(b,thick,h),p(a,thick,h)];m.quad(q[0],q[1],q[5],q[4],col);m.quad(q[3],q[7],q[6],q[2],col);m.quad(q[4],q[5],q[6],q[7],col);m.quad(q[0],q[3],q[2],q[1],col)}m.parts++}
function mergeGeometry(a,b){return {positions:a.positions.concat(b.positions),normals:a.normals.concat(b.normals),colors:a.colors.concat(b.colors),emission:a.emission.concat(b.emission),parts:a.parts+b.parts}}
export function buildShip(options={}){
 const {seed=1,id='wayfarer',archetype='wayfarer'}=options,p=shipProfile(options),r=rng(`${BASE_VERSION}:${seed}:${id}:structure`),m=new MeshBuilder(),base=rgb(p.palette[0]),accent=rgb(p.palette[1]),dark=mix(base,C.black,.55),light=mix(base,C.light,.45),glow=archetype==='sentinel'?rgb(0xbca5ff):archetype==='raider'?rgb(0xf0a65e):C.teal;
 let pods=[],decks=[],emitters=[]; const body=(x0,x1,w0,h0,w1,h1,y=0,z=0,col=base)=>{m.hull(x0,x1,w0,h0,w1,h1,[0,y,z],col);decks.push({x:(x0+x1)/2,l:x1-x0,y:y+Math.min(h0,h1),z,w:Math.min(w0,w1)})};
 const pod=(x0,x1,w,h,z,y=0,col=base)=>{body(x0,x1,w,h,w*.85,h*.85,y,z,col);pods.push({x:x0,z,y,r:Math.min(w,h)*.76})};
 const engine=(x,z,y,rad)=>{emitters.push({position:[x-.61,y,z],radius:rad});m.cylinder(x-.30,x+.42,y,z,rad*1.24,rad,dark,0,14);m.cylinder(x-.39,x-.29,y,z,rad,rad,C.black,0,14);m.cylinder(x-.41,x-.38,y,z,rad*.72,rad*.72,glow,.96,14);m.cylinder(x-.61,x-.41,y,z,rad*.25,rad*.65,glow,.8,12)};
 const beam=(x0,x1,z,w=.13,y=0)=>m.box([(x0+x1)/2,y,z],[x1-x0,.22,w],dark);
 const crossbar=(x,z,w,y=0)=>m.box([x,y,z],[.42,.28,w],dark);
 let f=p.family,stretch=.84+r()*.35,span=.86+r()*.34;
 if(f==='salvage tug'){
  let g=legacyShip({seed,id,archetype}); // Keep the identifiable canonical tug layout.
  let side=hash(seed)%2===0?1:-1;let count=1+Math.floor(r()*3);for(let i=0;i<count;i++){let x=-1.8+i*.94;m.box([x,-.22,side*1.7],[.72,.55,.68],mix(base,accent,r()*.5));m.box([x,.09,side*1.7],[.5,.06,.54],accent);}
  m.box([-1.4,1.03,-side*.7],[1.1,.17,.45],accent);return {...mergeGeometry(g,m.result()),profile:p,emitters:g.emitters};
 }
 if(f==='needle'){
  body(-3.9,1.3,.49,.47,.36,.32);body(1.3,4.5,.36,.32,.06,.08);for(let z of [-1,1]){m.prism([[-.6,z*.25],[-2.7,z*1.7],[-3.6,z*1.35],[-2.2,z*.4]],-.10,.10,base);pod(-3.8,-1.65,.32,.31,z*.83);}
 }else if(f==='razorwing'){
  body(-2.8,2.8,.77,.54,.09,.15);for(let z of [-1,1]){m.prism([[2.3,z*.21],[-1.6,z*3.15*span],[-3.15,z*2.45*span],[-2.1,z*.56]],-.15,.15,base);pod(-2.95,-1.35,.4,.37,z*1.65);m.box([-1.45,.17,z*2.05],[.64,.045,.65],accent);}
 }else if(f==='hammerhead'){
  body(-3,1.6,.62,.67,.92,.66);body(.45,2.6,2.5*span,.55,2.3*span,.4,0,0,base);for(let z of [-1,1]){pod(-3.2,-.7,.49,.48,z*.92);m.hull(1.6,3.1,.51,.42,.37,.25,[0,0,z*1.68],dark);}
 }else if(f==='armoured brick'){
  body(-2.9,2.35,1.55*span,1.12,1.43*span,.92);body(2.35,3.05,1.43,.92,.9,.62);for(let z of [-1,1]){pod(-3.2,-.5,.53,.65,z*1.63);m.box([.35,.35,z*1.59],[3.0,.55,.24],accent);}
 }else if(f==='forked corsair'){
  body(-3.1,.85,.75,.61,.64,.5);crossbar(.45,0,2.55);for(let z of [-1,1]){pod(-2.65,2.0,.47,.36,z*1.37);body(2,4.0,.47,.36,.085,.11,0,z*1.37,base);m.box([1.45,.41,z*1.37],[.76,.07,.62],accent);}
 }else if(f==='twin hull'){
  for(let z of [-1,1]){pod(-3.1,2.3,.67,.62,z*1.6*span);body(2.3,3.1,.57,.53,.23,.25,0,z*1.6*span);}
  crossbar(-1.65,0,3.7*span);crossbar(1.0,0,3.7*span);body(-.9,1.7,.47,.32,.34,.25,.25,0,dark);
 }else if(f==='tri-prong'){
  body(-2.8,3.45,.61,.55,.14,.19);for(let z of [-1,1]){m.prism([[.9,z*.4],[-.5,z*2.4],[-2.7,z*2.4],[-2.1,z*.45]],-.18,.16,dark);pod(-3.25,.35,.57,.45,z*2.05);body(.35,2.1,.48,.38,.12,.12,0,z*2.05);}
  pods.push({x:-2.8,z:0,y:0,r:.42});
 }else if(f==='disc probe'){
  frameRing(m,[0,0,0],2.8*stretch,2.6*span,1.7,.30,base,12);body(-2.55,2.65,.68,.65,.68,.35);for(let z of [-1,1]){crossbar(0,z*.78,1.6);pod(-1.95,-.2,.47,.39,z*1.5);m.box([.55,.35,z*1.87],[.65,.08,.55],accent,.15);}
 }else if(f==='ring frame'){
  frameRing(m,[.25,0,0],2.8*stretch,2.5*span,.39,.27,base,12);body(-3.0,2.8,.48,.55,.26,.3);for(let z of [-1,1]){crossbar(-.8,0,4.8*span);crossbar(1.25,0,3.75*span);pod(-2.3,-.65,.43,.43,z*1.65);m.box([.2,.31,z*2.3*span],[.73,.13,.23],accent,.25);}
 }else if(f==='cargo barge'){
  body(-3.45,3.25,.73,.63,.6,.5);for(let z of [-1,1]){crossbar(-2.2,0,4.7);crossbar(1.65,0,4.7);for(let i=0;i<3+Math.floor(r()*2);i++){let x=-2.4+i*1.42;body(x,x+1.17,.86,.78,.86,.78,-.05,z*1.38,i%2?base:light);m.box([x+.6,.78,z*1.38],[.86,.08,1.2],accent);}pods.push({x:-3.35,z:z*1.6,y:0,r:.46});}
 }else if(f==='spine'){
  body(-4.35,4.1,.37,.42,.28,.32);for(let i=0;i<4;i++){let x=-3.1+i*1.65;crossbar(x,0,3.1);for(let z of [-1,1])if(!(i===2&&z===1&&p.asymmetry>.35))body(x-.52,x+.65,.66,.48+r()*.24,.61,.45,0,z*1.03,i%2?light:base);}for(let z of [-1,1])pod(-4.25,-2.9,.52,.5,z*.91);
 }else{ // asymmetric cutter, connected offset mass and a smaller counterweight.
  body(-3.15,3.3,.66,.63,.28,.30);let sign=r()<.5?-1:1;crossbar(-.55,sign*.65,2.8);pod(-2.95,1.95,.95,.77,sign*1.54);body(-1.9,.25,.43,.42,.35,.31,0,-sign*.97,dark);crossbar(-1.45,-sign*.65,1.9);pods.push({x:-3.15,z:0,y:0,r:.43});
 }
 // Dorsal command module + windows; exposed machinery varies independently of hull family.
 let d=decks[0];m.hull(d.x-.3,d.x+.65,.38,.23,.28,.16,[0,d.y+.12,d.z],dark);for(let i=-2;i<=2;i++)m.box([d.x+.48,d.y+.29,d.z+i*.115],[.18,.045,.07],glow,.85);
 for(let j=0;j<decks.length;j++){let d=decks[j];for(let i=0;i<Math.min(4,Math.floor(d.l/.42));i++){let x=d.x-d.l*.36+i*d.l*.22;let zz=d.z+(r()-.5)*d.w*.75;let col=i===0?accent:mix(base,light,r()*.55);if(p.condition==='battle-scarred'&&r()<.26)col=C.black;if(p.condition==='weathered')col=mix(col,rgb(0x9b7753),r()*.38);m.box([x,d.y+.045,zz],[Math.min(.65,d.l*.19),.085,d.w*.77],col);if(p.condition==='patched'&&r()<.45)m.box([x,d.y+.10,zz],[.22,.035,d.w*.51],accent);}}
 if(!pods.length)pods.push({x:-3,z:0,y:0,r:.4});for(let v of pods)engine(v.x,v.z,v.y,v.r);
 // Extra small auxiliary thrusters are attached to the largest body, not floating free.
 if(p.auxThrusters>0&&f!=='disc probe'){let e=pods[0];engine(e.x+.3,e.z,e.y+.46,Math.min(.19,e.r*.48))}if(p.auxThrusters>1&&pods.length>1){let e=pods[1];engine(e.x+.3,e.z,e.y+.46,Math.min(.19,e.r*.48))}
 m.box([d.x-.5,d.y+.33,d.z],[.2,.65,.17],dark);m.box([d.x-.5,d.y+.69,d.z],[.27,.08,.27],glow,.8);
 for(let side of [-1,1]){let z=d.z+side*d.w*.58;m.cylinder(d.x-.1,d.x+.6,d.y+.18,z,.075,.06,dark);m.box([d.x+.3,d.y+.18,z],[.12,.12,.13],accent)}
 // Vary overall length, height and span independently, without altering the role's basic architecture.
 let g=m.result(),scale=[.84+r()*.33,.88+r()*.32,.89+r()*.32];for(let i=0;i<g.positions.length;i+=3){for(let j=0;j<3;j++)g.positions[i+j]*=scale[j];const n=norm(g.normals.slice(i,i+3).map((v,j)=>v/scale[j]));g.normals.splice(i,3,...n)}
 return {...g,profile:p,emitters:emitters.map(e=>({position:e.position.map((v,i)=>v*scale[i]),radius:e.radius*Math.min(scale[1],scale[2])}))};
}
const worldClasses={terrestrial:['ocean','desert','ice','volcanic','toxic','temperate','scarred'],moon:['basalt','chalk','rust','fractured ice'],gas:['amber bands','violet storms','blue methane','pale cream','emerald bands'],star:['red dwarf','gold star','blue-white star']};
export function bodyProfile({seed=1,id='planet',kind='terrestrial'}={}){if(!worldClasses[kind])throw Error('Unknown celestial kind');const r=rng(`${BASE_VERSION}:${seed}:${id}:world-profile`);return{family:macro(seed,id,worldClasses[kind]),rings:kind==='gas'?macro(seed,id+'ring',[0,3,7,12]):0,tilt:(r()-.5)*1.05,roughness:.5+r(),moonCount:Math.floor(r()*4)}}
const colorTable={ocean:[0x163f80,0x36a9b3,0x6c9e7c,0xdce9e5],desert:[0x743b26,0xd78c49,0xe6c793,0xb4673e],ice:[0x456e96,0x93cbd5,0xe3f0ed,0x5c81a5],volcanic:[0x1b2229,0x45323a,0x8b3829,0xf68f2b],toxic:[0x364c21,0x89943a,0xc8b44d,0x7a724b],temperate:[0x174c82,0x477d9e,0x70905a,0xc4ae79],scarred:[0x4f465e,0x9c6c65,0xc5a18b,0x251e35],basalt:[0x242d3b,0x555e6d,0xa0a4a4,0x31333d],chalk:[0x696a6b,0xafb4b0,0xe4ddc9,0x686878],rust:[0x643b35,0xb36544,0xd6ad80,0x4f3942],'fractured ice':[0x375671,0x7eacbe,0xd5e6df,0x456d84],'amber bands':[0x8f4935,0xe5aa6a,0xf8dcac,0xa96547],'violet storms':[0x352949,0x855696,0xb9a3cd,0x55426c],'blue methane':[0x1b3d78,0x4a92bc,0x9ad4df,0x294e8d],'pale cream':[0x7a6c5d,0xc6b99d,0xf2ebd0,0xb19a79],'emerald bands':[0x194a48,0x63a381,0xc1d8a5,0x3f7664],'red dwarf':[0xb33322,0xff7133,0xffc080,0xffe7ac],'gold star':[0xe78030,0xffc34c,0xfff2bc,0xffd991],'blue-white star':[0x8cabee,0xc5dfff,0xf4ffff,0xb6cfff]};
export function buildCelestial({seed=1,id='planet',kind='terrestrial',radius=2.6,detail=4}={}){
 if(!(radius>0&&radius<=100)||!Number.isInteger(detail)||detail<1||detail>5)throw Error('Invalid celestial geometry bounds');const p=bodyProfile({seed,id,kind}),r=rng(`${BASE_VERSION}:${seed}:${id}:terrain`),m=new MeshBuilder(),cols=colorTable[p.family].map(rgb),phase=Array.from({length:8},()=>r()*6.283),craters=Array.from({length:kind==='moon'?12+Math.floor(r()*26):7},()=>({d:norm([r()*2-1,r()*2-1,r()*2-1]),rad:.09+r()*.28,deep:.025+r()*.07}));
 const noise=([x,y,z])=>.55*Math.sin(5*x+3*y+phase[0])*Math.cos(4*z+phase[1])+.3*Math.sin(12*y-5*z+phase[2])*Math.cos(10*x+phase[3])+.15*Math.sin(28*z+10*y+phase[4])*Math.sin(23*x+phase[5]);
 function crater(d){let v=0;for(let c of craters){let k=Math.acos(clamp(dot(d,c.d),-1,1))/c.rad;if(k<1.35)v+=k<1?-c.deep*(1-k*k):.022*Math.max(0,1-Math.abs(k-1.12)/.23)}return v}
 const crack=d=>Math.abs(Math.sin(13*d[0]+10*d[2]+phase[6]+noise(d)*2));
 const height=d=>kind==='moon'?noise(d)*.035*p.roughness+crater(d):kind==='terrestrial'?Math.max(0,noise(d))*(p.family==='ocean'?.012:p.family==='scarred'?.085:.043)*p.roughness+(p.family==='scarred'?crater(d)*.7:0):0;
 for(let [a,b,c] of faces(detail)){let d=norm(add(add(a,b),c)),n=noise(d),col,emit=0,k=p.family;
 if(kind==='gas'){let band=.5+.5*Math.sin(d[1]*(12+phase[6]*5)+n*(k==='violet storms'?8:2)+phase[7]);col=mix(cols[0],cols[1],band);col=mix(col,cols[2],.22+.18*Math.sin(d[1]*59+n));let storm=dot(d,norm([.6,.2,-.8]));if(k==='violet storms'&&storm>.94)col=mix(col,cols[2],.72);}
 else if(kind==='star'){col=mix(cols[0],cols[2],clamp(.65+n*.5));emit=.98}
 else if(kind==='moon'){col=mix(cols[0],cols[2],clamp(.47+n*.6+height(d)*4));if(k==='fractured ice'&&crack(d)<.15)col=cols[3];}
 else if(k==='ocean'||k==='temperate'){let sea=k==='ocean'?.26:-.08;col=n<sea?mix(cols[0],cols[1],clamp(.32+n*.6)):mix(cols[2],cols[3],clamp((n-sea)*2));if(Math.abs(d[1])>.84+n*.13)col=rgb(0xe2f0e8);if(Math.sin(d[0]*12+d[2]*6+phase[7])+n*2>1.15)col=mix(col,rgb(0xe1ebef),.52);}
 else if(k==='volcanic'){col=mix(cols[0],cols[2],clamp(.35+n));if(crack(d)<.13&&n>.02){col=cols[3];emit=.83}}
 else if(k==='ice'){col=mix(cols[0],cols[2],clamp(.62+n));if(crack(d)<.12)col=cols[3];}
 else if(k==='scarred'){col=mix(cols[0],cols[2],clamp(.5+n));if(crack(d)<.17)col=cols[3];}
 else{col=mix(cols[0],cols[2],clamp(.5+n*.83));if(k==='desert')col=mix(col,cols[3],.25+.2*Math.sin(20*d[0]+n*5));}
 m.tri(...[a,b,c].map(v=>mul(v,radius*(1+height(v)))),col,emit,[a,b,c]);}
 m.parts=1;return {...m.result(),profile:p};
}
export function buildRings(radius,seed,bands=8){if(!Number.isInteger(bands)||bands<1||bands>14||!(radius>0&&radius<=100))throw Error('Invalid ring bounds');const m=new MeshBuilder(),r=rng(`${seed}:rings`),inner=1.20+r()*.23,step=(.65+r()*.3)/bands,pal=pick([[0x6c697e,0xcac9db],[0x8b6954,0xe4c697],[0x446b76,0xaad1d3]],r);for(let j=0;j<bands;j++){let a=radius*(inner+j*step),b=a+radius*step*(.45+r()*.45),col=mix(rgb(pal[0]),rgb(pal[1]),r());for(let i=0;i<96;i++){let t=i/96*6.28318530718,u=(i+1)/96*6.28318530718,pt=(q,k)=>[Math.cos(q)*k,0,Math.sin(q)*k];m.quad(pt(t,a),pt(u,a),pt(u,b),pt(t,b),col,.25)}}m.parts=bands;return m.result()}
// Environmental variety: irregular rocks, modular station, and derelict debris.
// DS3D-3 environmental geometry: entirely fictional, independent of game state.
const stationFamilies=['wheel habitat','cross dock','linear refinery','twin ring','relay spire','open shipyard','stacked habitat','radial observatory'];
const stationPalettes=[[0x899b9d,0xdbad59],[0x7c858f,0x57c5c2],[0xaaa18e,0xb8754c],[0x626c84,0xb09ce0]];
function envColor(seed,id){const r=rng(`${seed}:${id}:palette`);return pick(stationPalettes,r).map(rgb)}
function beam(m,a,b,w,col){const d=sub(b,a),u=norm(d),v=norm(cross(u,Math.abs(u[1])>.9?[0,0,1]:[0,1,0])),q=norm(cross(u,v));const ring=p=>[add(add(p,mul(v,w)),mul(q,w)),add(add(p,mul(v,-w)),mul(q,w)),add(add(p,mul(v,-w)),mul(q,-w)),add(add(p,mul(v,w)),mul(q,-w))];let x=ring(a),y=ring(b);for(let i=0;i<4;i++)m.quad(x[i],x[(i+1)%4],y[(i+1)%4],y[i],col);m.quad(...x,col);m.quad(...y.slice().reverse(),col);m.parts++}
function truss(m,a,b,width,col){let d=sub(b,a),v=norm(cross(norm(d),[0,1,0]));if(Math.hypot(...v)<.1)v=[1,0,0];let o=mul(v,width);for(let sign of [-1,1])beam(m,add(a,mul(o,sign)),add(b,mul(o,sign)),.055,col);for(let i=0;i<5;i++){let p=add(a,mul(d,i/5)),q=add(a,mul(d,(i+1)/5));beam(m,add(p,mul(o,i%2?1:-1)),add(q,mul(o,i%2?-1:1)),.045,col)}}
function module(m,x,z,l,w,h,base,accent,active=true,y=0){m.hull(x-l/2,x+l/2,w,h,w*.86,h*.83,[0,y,z],base);m.box([x,y+h+.04,z],[l*.62,.10,w*1.24],C.dark);for(let i=0;i<4;i++){let px=x-l*.34+i*l*.22;m.box([px,y+h+.11,z],[l*.10,.04,w*.78],i===0?accent:C.light);if(active)m.box([px,y+.14,z+w*.91],[l*.075,.10,.035],C.teal,.85)}m.box([x+l*.35,y+.06,z],[.14,.28,w*1.8],accent)}
export function buildStation(seed,{abandoned=false}={}){const r=rng(`${seed}:station04`),m=new MeshBuilder(),family=macro(seed,'station',stationFamilies),[base,accent]=envColor(seed,'station'),dark=mix(base,C.black,.62),active=!abandoned;const mod=(x,z,l,w,h,y=0)=>module(m,x,z,l,w,h,base,accent,active,y);const arm=(a,b)=>truss(m,a,b,.18,dark);mod(0,0,5.4,.55,.5);
 if(family==='wheel habitat'||family==='twin ring'){frameRing(m,[0,0,0],3.45,3.45,.52,.24,base,20);for(let a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){let p=[Math.cos(a)*2.95,0,Math.sin(a)*2.95];arm([0,0,0],p);m.box([p[0],.34,p[2]],[.66,.17,.66],accent);if(active)m.box([p[0],.45,p[2]],[.17,.06,.17],C.teal,.85)}if(family==='twin ring'){frameRing(m,[0,1.35,0],2.55,2.55,.38,.19,base,16);for(let z of [-2,2])beam(m,[0,0,z],[0,1.35,z],.14,dark)}}
 else if(family==='cross dock'){for(let z of [-1,1]){arm([0,0,0],[0,0,z*3.15]);mod(0,z*3.15,4.5,.43,.44);for(let x of [-1.6,1.6])m.box([x,-.18,z*3.8],[.95,.29,.65],accent)}}
 else if(family==='linear refinery'){for(let x of [-2.2,0,2.2]){for(let z of [-1,1]){arm([x,0,0],[x,0,z*1.5]);m.cylinder(x-.72,x+.72,0,z*1.5,.66,.66,base);m.cylinder(x-.79,x-.68,0,z*1.5,.72,.72,dark);m.cylinder(x+.68,x+.79,0,z*1.5,.72,.72,accent);m.box([x,.72,z*1.5],[.45,.18,.55],dark)}}}
 else if(family==='relay spire'){for(let i=0;i<4;i++){let y=.45+i*.65;mod(0,0,2.3-i*.37,.56-i*.07,.26,y);beam(m,[0,y,0],[0,y+.7,0],.10,dark)}for(let z of [-1,1]){arm([0,0,0],[0,0,z*2.9]);m.prism([[-.95,z*1.7],[.95,z*1.7],[1.2,z*3.05],[-1.2,z*3.05]],-.15,.06,dark);for(let x=-.8;x<1;x+=.4)m.box([x,.075,z*2.42],[.32,.045,1.2],rgb(0x567b9e));}m.box([0,3.25,0],[.15,.75,.15],accent);if(active)m.box([0,3.65,0],[.30,.14,.30],C.teal,.95)}
 else if(family==='open shipyard'){for(let z of [-1,1]){arm([-2.7,0,0],[-2.7,0,z*2.75]);arm([2.7,0,0],[2.7,0,z*2.75]);for(let x of [-2.7,2.7]){beam(m,[x,0,z*2.75],[x,1.8,z*2.75],.14,base);beam(m,[x,1.8,z*2.75],[x,1.8,0],.10,base)}arm([-2.7,1.8,z*2.75],[2.7,1.8,z*2.75]);mod(0,z*2.75,4.8,.4,.36);m.box([.6,-.22,z*1.9],[.75,.28,1.15],accent)}}
 else if(family==='stacked habitat'){for(let y of [-1.05,.9,2.0]){mod(0,0,3.1,.95,.40,y);for(let z of [-.7,.7])beam(m,[0,y-.6,z],[0,y+.6,z],.10,dark)}for(let z of [-1,1]){arm([0,0,0],[0,0,z*2.45]);mod(0,z*2.45,2.1,.55,.4)}}
 else {for(let i=0;i<5;i++){let a=i*Math.PI*2/5,p=[Math.cos(a)*2.75,0,Math.sin(a)*2.75];arm([0,0,0],p);m.box(p,[.85,.48,.85],base);beam(m,p,add(p,[0,.65,0]),.10,dark);let q=add(p,[0,.7,0]);for(let j=0;j<12;j++){let a=j*Math.PI*2/12,b=(j+1)*Math.PI*2/12;m.tri(q,add(q,[.63*Math.cos(a),.30,.63*Math.sin(a)]),add(q,[.63*Math.cos(b),.30,.63*Math.sin(b)]),base)}if(active)m.box(add(p,[0,.68,0]),[.12,.24,.12],accent,.6)}}
 // A common docking transponder and seeded maintenance panels establish visual continuity.
 for(let x of [-2.2,2.2]){m.box([x,.63,0],[.55,.22,.55],accent);if(active)m.box([x,.78,0],[.16,.06,.16],C.teal,.9)}for(let i=0;i<5;i++){let x=-1.6+i*.8;m.box([x,.57,0],[.37,.06,.36],mix(base,C.dark,r()*.5))}
 return {...m.result(),profile:{family,condition:abandoned?'unpowered':'operational'}}}
const rockFamilies=['carbonaceous','iron nickel','ice rubble','silicate','ore rich'];
export function buildAsteroid(seed,radius=1){if(!Number.isFinite(radius)||radius<=0||radius>100)throw Error('Invalid asteroid radius');const r=rng(`${seed}:rock04`),m=new MeshBuilder(),family=macro(seed,'rock',rockFamilies),ph=r()*6.28,stretch=[.74+r()*.45,.65+r()*.5,.78+r()*.7],pal={'carbonaceous':[0x222b36,0x65717a],'iron nickel':[0x50443e,0xba906b],'ice rubble':[0x416780,0xc0e6e3],silicate:[0x5e514b,0xbeb29b],'ore rich':[0x3d4147,0x9b9275]}[family].map(rgb);const noise=([x,y,z])=>.22*Math.sin(x*8+y*5+ph)*Math.cos(z*7+ph)+.15*Math.sin(y*15+z*8+ph);for(let [a,b,c] of faces(radius>1.2?2:1)){const d=norm(add(add(a,b),c)),n=noise(d);let col=mix(pal[0],pal[1],clamp(.45+n*1.6));if(family==='ore rich'&&Math.abs(Math.sin(d[0]*12+d[2]*7+ph))<.15)col=rgb(0xbb9850);m.tri(...[a,b,c].map(v=>mul(v,radius*(1+noise(v))).map((x,i)=>x*stretch[i])),col)}m.parts=1;return {...m.result(),profile:{family}}}
const wreckFamilies=['split freighter','stripped tug','sheared courier','collapsed habitat'];
export function buildDerelict(seed){const r=rng(`${seed}:wreck04`),m=new MeshBuilder(),family=macro(seed,'wreck',wreckFamilies),[base,accent]=envColor(seed,'wreck'),dark=mix(base,C.black,.66),burn=rgb(0x332f35),damage=family==='split freighter'?1.4:family==='sheared courier'?1.0:.75;
 // Two hull sections terminate at exposed ribbing. The middle is missing, not painted on.
 const front=family==='sheared courier'?3.8:3.0,wide=family==='collapsed habitat'?1.55:family==='stripped tug'?.82:1.1;
 m.hull(-3.4,-damage,wide,.67,wide,.67,[0,0,0],base,.2,true,false);m.hull(damage,front,wide,.66,wide*.24,.32,[0,-.08,.25],base,.2,false,true);m.box([-damage-.22,0,0],[.06,1.04,wide*1.65],burn);m.box([damage+.24,-.08,.25],[.06,1.02,wide*1.55],burn);for(let x of [-damage,damage]){for(let z of [-1,1]){m.box([x,.08,z*wide*.85],[.14,1.02,.19],burn);beam(m,[x,.55,z*wide*.82],[x+Math.sign(x)*.4,.32,z*wide*.45],.07,C.dark)}}
 // Broken spars project from each fractured end; no live drive or windows.
 for(let i=0;i<6;i++){let z=(i-2.5)*wide*.32,y=(i%2-.5)*.8;beam(m,[-damage-.1,y,z],[-damage+.46+r()*.40,y+(r()-.5)*.4,z+(r()-.5)*.35],.045,dark);beam(m,[damage+.1,y,z+.25],[damage-.38-r()*.34,y+(r()-.5)*.32,z+.25],.045,dark)}
 for(let side of [-1,1]){if(family==='stripped tug'&&side===1)continue;module(m,-2.1,side*wide*1.28,1.75,.48,.44,base,accent,false);m.cylinder(-3.74,-2.93,0,side*wide*.75,.36,.44,dark);m.cylinder(-3.80,-3.73,0,side*wide*.75,.29,.29,C.black);if(family==='collapsed habitat')beam(m,[-2,0,side*wide],[-.65,.65,side*wide*1.7],.1,burn)}
 for(let i=0;i<8;i++){let x=i<4?-3.15+i*.39:damage+.2+(i-4)*.42,z=(r()-.5)*wide;m.box([x,.73,z],[.28+r()*.22,.055,.34],i%3===0?burn:mix(base,accent,r()*.5))}return {...m.result(),profile:{family,condition:'structurally breached',gap:damage*2}}}
export function buildDebris(seed){let r=rng(`${seed}:debris04`),m=new MeshBuilder(),kind=macro(seed,'debris',['armour plate','broken girder','cargo fragment','engine fragment']);let col=mix(C.steel,C.dark,r()*.6);if(kind==='armour plate')m.prism([[-.6,-.35],[.48,-.26],[.62,.18],[-.22,.42]],-.065,.065,col);else if(kind==='broken girder'){beam(m,[-.65,0,0],[.58,.12,0],.08,col);beam(m,[0,0,0],[.1,.36,.35],.055,C.dark)}else if(kind==='cargo fragment'){m.box([0,0,0],[.63,.43,.49],col);m.box([.03,.23,0],[.18,.04,.48],C.amber)}else{m.cylinder(-.42,.41,0,0,.28,.22,col);m.cylinder(-.48,-.42,0,0,.21,.21,C.black)}return {...m.result(),profile:{family:kind}}}
export function buildMiningRig(seed){let m=new MeshBuilder(),r=rng(`${seed}:mine04`),family=macro(seed,'mine',['surface drill','ore refinery','extraction gantry','prospecting outpost']),[base,accent]=envColor(seed,'mine'),dark=C.dark; // y=0 mounting plane; scene embeds the feet in the asteroid.
 for(let x of [-1.15,1.15])for(let z of [-.78,.78]){beam(m,[x,-.9,z],[x,.5,z],.12,dark);m.box([x,-.9,z],[.45,.20,.43],accent)}m.box([0,.52,0],[2.85,.25,2.1],base);module(m,-.45,-.38,1.3,.45,.38,base,accent,true,.87);for(let z of [-.7,.7]){beam(m,[-1.2,.65,z],[1.2,.65,z],.065,accent)}
 if(family==='surface drill'||family==='extraction gantry'){for(let x of [.55,1.15])beam(m,[x,.65,.3],[x,2.5,.3],.09,dark);truss(m,[.52,2.45,.3],[1.18,2.45,.3],.13,base);beam(m,[.85,2.3,.3],[.85,-.48,.3],.14,accent);m.box([.85,1.35,.3],[.45,.48,.45],base);if(family==='extraction gantry')truss(m,[1.15,2.4,.3],[2.65,2.4,.3],.2,base)}else if(family==='ore refinery'){for(let z of [-.5,.55])m.cylinder(.16,1.32,1.08,z,.43,.43,base);beam(m,[1.2,1.5,0],[1.2,2.35,0],.12,dark)}else{m.box([.8,1.14,.4],[.7,.95,.66],base);beam(m,[.8,1.62,.4],[.8,2.45,.4],.07,dark);m.box([.8,2.46,.4],[.38,.09,.38],C.teal,.85)}for(let i=0;i<3;i++)m.box([-1.03+i*.33,.69,.73],[.23,.12,.27],i%2?accent:dark);return {...m.result(),profile:{family}}}
const nebulaFamilies=['ion veil','copper rift','violet nursery','emerald filament','blue reflection','ashen dust'];
export function buildNebula(seed){const family=macro(seed,'nebula',nebulaFamilies),r=rng(`${seed}:nebula04`),pal={'ion veil':[0x166c83,0x37b6c9],'copper rift':[0x732d32,0xd48a54],'violet nursery':[0x47337e,0xaa64c5],'emerald filament':[0x165f57,0x70bc84],'blue reflection':[0x243b81,0x649ade],'ashen dust':[0x434b62,0x9b8d83]}[family].map(rgb),positions=[],colors=[],sizes=[],opacity=[]; // World-space glow particles behind scene geometry, no texture files.
 for(let i=0;i<288;i++){let a=i/288*Math.PI*2,band=-.22+Math.sin(a*2+(r()-.5)*.5)*.20,lat=band+(r()-.5)*.55,rad=78+r()*34;positions.push(Math.cos(a)*Math.cos(lat)*rad,Math.sin(lat)*rad,Math.sin(a)*Math.cos(lat)*rad);colors.push(...mix(pal[0],pal[1],r()));sizes.push(.17+r()*.42);opacity.push(.12+r()*.16)}return {family,positions,colors,sizes,opacity}}
// DS3D-4: canonical room order matches ART03, never changes gameplay topology.
export const INTERIOR_ROOMS=['engines','reactor','weapons','bridge','cargo','life_support','shields','medbay'];
const interiorPower={engines:2,weapons:2,life_support:1,shields:1,medbay:0};
const crewLooks={mara:[0xb56b43,0xe5b497,0x668b9f],ivo:[0x23292c,0xd3a57e,0xe5b342],nia:[0x211b20,0x8b5239,0x546b82],elias:[0xa0a6a4,0xd7b69a,0xa3c6be],sana:[0x292830,0xc99f84,0x427fa0],tomas:[0x604432,0xb58363,0xc88c4a],vesper:[0x403348,0xd4ad9c,0x967dba],rafi:[0x29272b,0xb48061,0x5f9d8d],amara:[0x704235,0xa66d51,0x8d9ba8],dax:[0x443b32,0xe0b493,0xa06a57],lyra:[0xbaa18b,0xe7c4ab,0x91a8a0],kit:[0x514b57,0xc59b80,0x7388bf]};
const roomName=id=>id.replaceAll('_',' ');
export function interiorPreset(name='normal'){
 const systems=Object.fromEntries(INTERIOR_ROOMS.map(id=>[id,{integrity:3,power:interiorPower[id]??0}]));
 const crew=[{id:'mara',name:'Mara Venn',station:'bridge',status:'ok',hp:8},{id:'ivo',name:'Ivo Chen',station:'engines',status:'ok',hp:8},{id:'nia',name:'Nia Okafor',station:'weapons',status:'ok',hp:8}];
 let fires=[],breaches=[];
 if(name==='damage'){systems.engines.integrity=1;systems.cargo.integrity=0;systems.life_support.integrity=1;systems.weapons.power=0;fires=['engines','life_support'];breaches=['cargo'];crew[1].status='down';crew[1].hp=0;crew[1].station=null}
 if(name==='expanded'){systems.engines.power=1;systems.weapons.power=1;systems.medbay.power=1;crew.push({id:'sana',name:'Sana Mori',station:'shields',status:'ok',hp:8},{id:'elias',name:'Elias Rook',station:'medbay',status:'ok',hp:8},{id:'kit',name:'Kit Arden',station:null,status:'ok',hp:8})}
 if(name==='blackout'){systems.reactor.integrity=0;for(const s of Object.values(systems))s.power=0;systems.shields.integrity=0;breaches=['shields'];crew[2].status='dead';crew[2].station=null;crew[2].hp=0}
 return {ship:{systems,fires,breaches},crew};
}
export function buildInterior({seed=2187,state=interiorPreset(),highlight=null}={}){
 const r=rng(`${seed}:interior:fittings`),m=new MeshBuilder(),objects=[],labels=[],manifest=[];
 const deck=rgb(0x465760),wall=rgb(0x687c83),rail=rgb(0x263b43),trim=rgb(0xb78b49),dark=rgb(0x203440),screen=rgb(0x5bd7bf),warn=rgb(0xf9a34c),red=rgb(0xe95d45),steel=rgb(0x839499),black=rgb(0x101d28);
 const addObj=(name,b)=>objects.push({name,geometry:b.result(),position:[0,0,0],rotation:[0,0,0],scale:1});
 // Underslung hull and tapered bow, with low open cutaway rim and exposed engine bells.
 m.hull(-5.85,-5.15,1.65,.28,2.82,.37,[0,-.52,0],rail);m.hull(-5.15,4.6,2.82,.37,2.82,.37,[0,-.52,0],deck);m.hull(4.6,6.05,2.82,.37,.48,.19,[0,-.52,0],rail);
 for(let side of [-1,1]){m.box([-.2,-.12,side*2.72],[9.4,.16,.24],trim);m.box([-.2,-.34,side*2.84],[9.5,.26,.18],wall);m.cylinder(-6.3,-5.13,-.4,side*1.43,.55,.48,steel);m.cylinder(-6.45,-6.3,-.4,side*1.43,.39,.39,black);let eng=state.ship.systems.engines; m.cylinder(-6.47,-6.45,-.4,side*1.43,.30,.30,eng.integrity>0&&eng.power>0?screen:rail,eng.integrity>0&&eng.power>0?.8:0)}
 m.box([-.25,.02,0],[10.35,.12,.83],dark);for(let i=0;i<17;i++){m.box([-5.15+i*.61,.09,0],[.018,.012,.8],rail);if(i%2===0)for(let z of [-.33,.33])m.box([-5.15+i*.61,.10,z],[.25,.016,.045],trim)}
 addObj('cutaway hull and passage',m);
 function box(b,x,z,w,d,h,col,base=.12,em=0){b.box([x,base+h/2,z],[w,h,d],col,em)}
 function console(b,x,z,live){box(b,x,z,.68,.32,.39,rail);box(b,x,z-.025,.56,.22,.07,live?screen:black,.51,live?.68:0);for(let i=0;i<3;i++)box(b,x-.18+i*.18,z+.12,.065,.07,.023,live?warn:dark,.52,live?.3:0)}
 function tank(b,x,z,live){box(b,x,z,.42,.58,.62,steel);box(b,x,z,.32,.62,.15,live?screen:dark,.32,live?.45:0);box(b,x,z,.19,.3,.12,rail,.74)}
 const locations={};
 for(let i=0;i<INTERIOR_ROOMS.length;i++){
  let id=INTERIOR_ROOMS[i],x=-3.85+(i%4)*2.55,z=i<4?-1.53:1.53,b=new MeshBuilder(),sys=state.ship.systems[id],integrity=sys.integrity,power=sys.power,fire=(state.ship.fires??[]).includes(id),breach=(state.ship.breaches??[]).includes(id),destroyed=integrity===0,requiresPower=Object.hasOwn(interiorPower,id),live=!destroyed&&(!requiresPower||power>0),status=destroyed?'DESTROYED':integrity<3?'DAMAGED':requiresPower&&!power?'OFFLINE':'READY',h=highlight===id;
  locations[id]=[x,z];manifest.push({id,name:roomName(id),integrity,power,fire,breach,status,crew:[]});
  const floor=destroyed?rgb(0x262c32):mix(deck,steel,.12+r()*.10),border=fire||breach||destroyed?red:integrity<3?warn:h?rgb(0xf6e6ad):live?screen:rail;
  // Tiles: damaged compartment has a genuine opening through its deck layer (lower hull still visible).
  for(let ix=0;ix<4;ix++)for(let iz=0;iz<3;iz++){if(breach&&ix===0&&iz===2)continue;box(b,x+(ix-1.5)*.56,z+(iz-1)*.65,.55,.64,.07,ix%2===0?floor:mix(floor,rail,.13),.07)}
  for(let side of [-1,1]){box(b,x+side*1.19,z,.12,2.17,.36,wall);box(b,x+side*1.19,z,.15,2.17,.045,border,.48,live?.16:0)}
  // Exterior cutaway bulkhead is kept low; corridor wall has an open doorway.
  let outer=Math.sign(z);box(b,x,z+outer*1.05,2.45,.13,.43,wall);box(b,x,z+outer*1.05,2.45,.16,.06,border,.55,.25);
  for(let dx of [-.80,.80])box(b,x+dx,z-outer*1.03,.81,.13,.22,rail);
  for(let k=0;k<4;k++)box(b,x-1.04+k*.18,z-outer*.84,.08,.11,.02,k%2?black:trim,.16);
  // Different fittings, same room identity across seeds.
  if(!destroyed){
   if(id==='bridge'){for(let dx of [-.62,.1,.78])console(b,x+dx,z-.64,live);box(b,x,z+.1,.45,.43,.20,rail);box(b,x,z+.24,.45,.16,.38,steel);box(b,x,z-.22,.85,.07,.35,live?screen:dark,.47,live?.4:0)}
   if(id==='engines'){for(let dz of [-.55,.52]){b.cylinder(x-.92,x+.22,.46,z+dz,.37,.3,steel);b.cylinder(x-.98,x-.9,.46,z+dz,.29,.29,live?screen:black,live?.65:0);for(let dx of [-.66,-.35,-.04])box(b,x+dx,z+dz,.065,.68,.09,rail,.79)}console(b,x+.76,z-.55,live)}
   if(id==='reactor'){box(b,x,z,.85,.85,.16,rail);for(let dz of [-.34,.34])b.cylinder(x-.42,x+.42,.55,z+dz,.25,.25,live?screen:black,live?.75:0);for(let dx of [-.44,.44])box(b,x+dx,z,.10,.94,.84,steel);console(b,x+.79,z-.67,live)}
   if(id==='weapons'){box(b,x,z-.53,.89,.73,.24,rail);b.cylinder(x-.15,x+.85,.56,z-.53,.20,.13,steel);box(b,x+.78,z-.53,.20,.45,.15,trim,.56);console(b,x-.66,z+.55,live);for(let dz of [.3,.61])box(b,x+.65,z+dz,.38,.2,.37,rail)}
   if(id==='cargo'){for(let a=0;a<3;a++)for(let k=0;k<2;k++){let xx=x-.76+a*.76,zz=z+(k-.5)*.99;box(b,xx,zz,.58,.67,.31+r()*.23,mix(trim,deck,r()*.6));box(b,xx,zz,.08,.69,.035,steel,.54)}}
   if(id==='life_support'){for(let dx of [-.66,0,.66])tank(b,x+dx,z-.43,live);box(b,x,z-.7,1.8,.12,.12,steel,.83);console(b,x+.63,z+.57,live)}
   if(id==='shields'){for(let dx of [-.66,.0,.66]){b.cylinder(x+dx-.22,x+dx+.22,.49,z-.37,.32,.32,steel);b.cylinder(x+dx-.25,x+dx-.22,.49,z-.37,.23,.23,live?screen:dark,live?.72:0)}console(b,x+.62,z+.55,live)}
   if(id==='medbay'){for(let dx of [-.65,.65]){box(b,x+dx,z-.37,.57,1.05,.22,steel);box(b,x+dx,z-.37,.49,.92,.10,rgb(0xb9d3c5),.34);box(b,x+dx,z-.66,.46,.28,.11,rgb(0xe6e9d7),.45);box(b,x+dx,z+.30,.09,.32,.46,rail)}console(b,x,z+.62,live)}
  }else{for(let k=0;k<6;k++){let dx=(r()-.5)*1.65,dz=(r()-.5)*1.4;box(b,x+dx,z+dz,.14+r()*.30,.15+r()*.22,.07+r()*.13,mix(steel,black,.65))}}
  if(integrity<3){for(let k=0;k<(3-integrity)*3;k++)box(b,x+(r()-.5)*1.8,z+(r()-.5)*1.6,.15+r()*.20,.06+r()*.13,.03,black,.16)}
  if(fire){for(let k=0;k<5;k++){let fx=x+.52+(r()-.5)*.44,fz=z+.28+(r()-.5)*.42,fy=.28+r()*.18;b.hull(fx-.12,fx+.12,.16,.20,.055,.34,[0,fy,fz],red,.35);b.hull(fx-.065,fx+.065,.07,.15,.02,.23,[0,fy+.15,fz],warn,.4)}}
  if(breach){box(b,x-.85,z+.69,.54,.56,.018,black,.13);for(let j=0;j<3;j++)box(b,x-.85+j*.17,z+.40,.08,.12,.06,red,.14,.45)}
  // Three integrity lamps along the room edge.
  for(let k=0;k<3;k++)box(b,x-.22+k*.22,z+outer*.90,.15,.07,.035,k<integrity?border:black,.58,k<integrity?.65:0);
  labels.push({id,text:roomName(id),position:[x,.78,z+outer*.83],status,integrity,power,fire,breach});addObj(id,b);
 }
 const living=(state.crew??[]).filter(c=>c.status!=='dead');
 for(let i=0;i<living.length;i++){
  let c=living[i],station=locations[c.station]?c.station:null,[x,z]=station?locations[station]:[-3.9+i*1.45,0],b=new MeshBuilder(),[hair,skin,suit]=(crewLooks[c.id]??[0x45413f,0xc3977a,0x71878e]).map(rgb);if(station){x+=station==='engines'?.72:-.35;z-=Math.sign(z)*.50;manifest.find(a=>a.id===station).crew.push(c.name??c.id)}
  let down=c.status==='down';if(down){box(b,x,z,.65,.23,.17,suit,.16);box(b,x+.38,z,.23,.23,.19,skin,.15);box(b,x+.47,z,.08,.25,.20,hair,.16);box(b,x-.40,z,.23,.18,.13,black,.14);box(b,x,z,.16,.27,.035,red,.34,.8)}else{for(let dz of [-.075,.075]){box(b,x,z+dz,.12,.12,.24,suit);box(b,x+.04,z+dz,.19,.13,.08,black)}box(b,x,z,.23,.27,.30,suit,.35);for(let dz of [-.18,.18])box(b,x,z+dz,.11,.10,.27,suit,.34);box(b,x,z,.21,.22,.22,skin,.67);box(b,x-.035,z,.20,.23,.10,hair,.82);box(b,x-.11,z,.07,.18,.14,hair,.69);box(b,x+.12,z,.035,.16,.06,screen,.49,.35)}
  addObj('crew:'+c.id,b);labels.push({id:'crew:'+c.id,text:(c.name??c.id).split(' ')[0],position:[x,down?.42:1.02,z],status:down?'DOWN':'CREW'});
 }
 return {objects,labels,rooms:manifest,crew:living.map(c=>({id:c.id,name:c.name??c.id,status:c.status,station:c.station??null,hp:c.hp})),deceased:(state.crew??[]).filter(c=>c.status==='dead').map(c=>c.name??c.id)};
}

const compositions=['binary suns','ringed horizon','asteroid crossing','lonely dwarf','industrial orbit','blue starfield','crowded moons','salvage frontier'];
export function createScene({seed=2187,mode='ship',ship={id:'wayfarer',archetype:'wayfarer'},state,highlight=null}={}){
 const objects=[],r=rng(`${BASE_VERSION}:${seed}:${mode}:composition`),addObject=(name,geometry,position,rotation=[0,0,0],scale=1)=>{objects.push({name,geometry,position,rotation,scale});return geometry};
 const body=(id,kind,radius,pos,detail=3,rings=false)=>{let g=addObject(id,buildCelestial({seed,id,kind,radius,detail}),pos);if(rings&&g.profile.rings)addObject(id+' rings',buildRings(radius,`${seed}:${id}`,g.profile.rings),pos,[g.profile.tilt,0,.22]);return g};
 const asteroidBelt=(n=18)=>{for(let i=0;i<n;i++){let t=i/(n-1),x=-7+t*14,y=-1.5+Math.sin(t*6.28)*.9+(r()-.5)*.65,z=-4+t*6;addObject(`rock ${i}`,buildAsteroid(`${seed}:${i}`,.11+r()*.39),[x,y,z],[r(),r(),r()])}};
 let desc='',profile={},eye=[7.7,5.4,15.5],stars=starfield(seed),nebula;const comp=macro(seed,mode+':sky',compositions);
 if(mode==='interior'){const interior=buildInterior({seed,state,highlight});return {seed,mode,objects:interior.objects,stars,camera:{eye:[2.4,15.1,12.9],target:[0,0,0],height:10.5},description:'Open-deck schematic · 8 systems · '+interior.crew.length+' crew aboard',profile:{family:'Wayfarer / deck 01'},composition:'cutaway',interior};}
 if(mode==='ship'){let g=addObject(ship.id,buildShip({seed,...ship}),[0,0,0],[0,-.32,0],1.18);profile=g.profile;desc=`${ship.id.replaceAll('_',' ')} · ${profile.family} · ${profile.condition}`;if(comp==='ringed horizon')body('remote giant','gas',3.2,[-9,-3,-7],3,true);else if(comp==='asteroid crossing'){for(let i=0;i<12;i++)addObject(`rock ${i}`,buildAsteroid(`${seed}:${i}`,.2+r()*.35),[(r()-.5)*16,-2.2-r()*2,-6-r()*3])}else if(comp==='binary suns'){body('remote sun','star',1.4,[-8,3,-9],2);body('companion','star',.65,[-5.7,3.6,-10],2)}else if(comp!=='lonely dwarf'){body('remote-world','terrestrial',2+r()*2,[-9,-2.8,-7],3);if(r()>.4)body('remote-moon','moon',.65,[6,2,-7],2)}}
 else if(['terrestrial','moon','gas'].includes(mode)){const rad=mode==='gas'?2.85:3.5,g=body(mode==='gas'?'giant':mode==='moon'?'moon':'planet',mode,rad,[0,0,0],4,true);profile=g.profile;desc=`${profile.family} · ${mode==='gas'?profile.rings+' ring bands':mode==='moon'?'airless satellite':'surface survey'} · ${profile.moonCount} companions`;for(let i=0;i<profile.moonCount;i++){let x=(i%2?-1:1)*(4.8+(i>1?1.6:0));body(`satellite ${i}`,'moon',.35+r()*.55,[x,1.5-i*.9,-2.5-i],2)}if(mode!=='gas')addObject('wayfarer',buildShip({seed}),[-4.4,-2.2,2.2],[0,.3,0],.26)}
 else if(mode==='system'){
  profile={family:comp};desc=`${comp} · seeded orbital composition (stylised scale)`;
  if(comp==='binary suns'){body('primary','star',2.05,[-3.7,.2,0],3);body('secondary','star',1.15,[-.1,1.7,-2],3);body('world','terrestrial',1.55,[3.8,-.6,0],3);body('moon','moon',.43,[5.6,.5,0],2)}
  else if(comp==='ringed horizon'){body('giant','gas',3.0,[.3,0,0],4,true);if(!objects.some(o=>o.name==='giant rings'))addObject('giant rings',buildRings(3,seed,7),[.3,0,0],[.35,0,.2]);body('distant star','star',.65,[-6,3,-5],2);body('moon','moon',.5,[5,1.9,-1],2)}
  else if(comp==='asteroid crossing'){body('world','terrestrial',2.0,[-3,1,-2],3);asteroidBelt(24);body('moon','moon',.75,[4,1.6,-4],2)}
  else if(comp==='lonely dwarf'){body('dwarf','star',1.3,[-4,1.8,-3],3);body('lonely moon','moon',.72,[2,-1,0],3)}
  else if(comp==='industrial orbit'){body('giant','gas',2.4,[-4,-.3,-2],3,true);addObject('station',buildStation(seed),[2.6,.4,0],[0,.2,.2],.72);addObject('freighter',buildShip({seed,id:'civilian',archetype:'salvager'}),[4.7,-1.6,2],[0,.6,0],.32)}
  else if(comp==='blue starfield'){body('blue sun','star',1.2,[-3,1,-2],3);body('world','terrestrial',2.2,[2,-.6,0],4);body('moon','moon',.57,[4.6,1.7,-1],2);nebula=buildNebula(seed)}
  else if(comp==='crowded moons'){body('giant','gas',2.3,[-1,0,0],3,true);for(let i=0;i<5;i++)body('moon '+i,'moon',.34+r()*.44,[(i%2?1:-1)*(3.8+i*.24),1.9-i*.95,-1+i*.27],2)}
  else{body('world','terrestrial',2.1,[-2.1,-.1,0],3);addObject('wreck',buildDerelict(seed),[3.5,-1,1],[.5,.8,.2],.5);asteroidBelt(10)}
 }else if(mode==='station'||mode==='abandoned'){const g=addObject('station',buildStation(seed,{abandoned:mode==='abandoned'}),[0,0,0],[.12,.1,0],1.13);profile=g.profile;desc=`${profile.family} · ${profile.condition}`;body('remote world','terrestrial',2.8,[-8,-2,-5],3);if(mode==='station')addObject('visiting ship',buildShip({seed,id:'visitor',archetype:'salvager'}),[4,-2,2],[0,.4,0],.4);else{for(let i=0;i<14;i++)addObject('fragment '+i,buildDebris(seed+':station:'+i),[(r()-.5)*11,(r()-.5)*4,-2-r()*4],[r(),r(),r()],.25+r()*.45);nebula=buildNebula(seed)}}
 else if(mode==='asteroids'){const family=macro(seed,'field',['dense belt','scattered rocks','ice swarm','boulder cluster','mineral ring']);profile={family};desc=`${family} · irregular seeded rock meshes`;let count=family==='dense belt'?42:family==='scattered rocks'?15:family==='boulder cluster'?20:32;for(let i=0;i<count;i++){let t=i/count,a=t*6.283,rad=4.5+r()*3,pos=family==='mineral ring'?[Math.cos(a)*rad,(r()-.5)*.8,Math.sin(a)*rad]:family==='boulder cluster'?[(r()-.5)*10,(r()-.5)*4,-3-r()*5]:[-8+t*16,-2.3+Math.sin(t*6.28)*1.2+(r()-.5)*2,-4+t*4];let key=family==='ice swarm'?Array.from({length:8},(_,k)=>`${seed}:${i}:ice:${k}`).find(k=>macro(k,'rock',rockFamilies)==='ice rubble')??`${seed}:${i}`:`${seed}:${i}`;addObject('rock '+i,buildAsteroid(key,.15+r()*(family==='boulder cluster'?1.05:.55)),pos,[r(),r(),r()])}addObject('wayfarer',buildShip({seed}),[0,0,1],[0,-.1,0],.75)}
 else if(mode==='derelict'){let g=addObject('wreck',buildDerelict(seed),[0,0,0],[.18,-.2,.14],1.18);profile=g.profile;desc=`${profile.family} · open hull · unpowered debris field`;for(let i=0;i<24;i++){let a=i/24*6.283,rad=3.8+r()*3;addObject('fragment '+i,buildDebris(`${seed}:${i}`),[Math.cos(a)*rad,(r()-.5)*3,Math.sin(a)*rad-1],[r()*3,r()*3,r()*3],.18+r()*.55)}addObject('survey ship',buildShip({seed}),[-4,-2,2],[0,.3,0],.38);nebula=buildNebula(seed)}
 else if(mode==='mining'){let rock=addObject('mine asteroid',buildAsteroid(`${seed}:mine`,2.65),[0,-1.8,0],[0,0,0]);let g=addObject('rig',buildMiningRig(seed),[0,.55,0],[0,0,0],1.05);profile={...g.profile,material:rock.profile.family};desc=`${g.profile.family} · ${rock.profile.family} deposit`;for(let i=0;i<12;i++)addObject('satellite rock '+i,buildAsteroid(`${seed}:mineral:${i}`,.2+r()*.6),[(i%2?1:-1)*(4+r()*3),(r()-.5)*3,-2-r()*5],[r(),r(),r()]);addObject('ore tender',buildShip({seed,id:'ore tender',archetype:'salvager'}),[4,-1.7,2],[0,.3,0],.43);eye=[8,6.8,17]}
 else if(mode==='nebula'){nebula=buildNebula(seed);profile={family:nebula.family};desc=`${nebula.family} · procedural spatial glow clouds`;body('distant star','star',.65,[-6,2,-8],2);addObject('wayfarer',buildShip({seed}),[0,0,0],[0,-.32,0],.93);body('distant moon','moon',1.2,[6,-1.2,-5],3)}
 else throw Error('Unknown scene mode');
 return {seed,mode,objects,stars,...(nebula?{nebula}:{}),camera:{eye,target:[0,0,0],height:10.5},description:desc,profile,composition:comp};
}

// Small reusable combat effect meshes. No game state or time in geometry construction.
export function combatEffectGeometry(kind,colour=0x7ce0d0){
 const m=new MeshBuilder(),c=rgb(colour);
 if(kind==='beam'){m.cylinder(-.5,.5,0,0,.012,.012,c,1,8);m.cylinder(-.5,.5,0,0,.004,.004,[1,1,1],1,6)}
 else if(kind==='projectile'){m.hull(-.48,.48,.09,.09,.02,.02,[0,0,0],c);m.box([-.3,0,0],[.4,.045,.045],c,1)}
 else if(kind==='shield'||kind==='scan'){
  // Crossed elliptical hoops: transparent gaps, no opaque sphere hiding the ship.
  for(let plane of [0,1])for(let i=0;i<48;i++){
   let a=i*Math.PI/24,b=(i+1)*Math.PI/24;
   const p=(t,r)=>plane===0?[Math.cos(t)*r*1.72,0,Math.sin(t)*r]:[Math.cos(t)*r*1.72,Math.sin(t)*r,0];
   m.quad(p(a,1),p(b,1),p(b,.974),p(a,.974),c,1);
  }
 }else if(kind==='fireball'||kind==='flash'){
  for(const [a,b,d] of faces(kind==='flash'?2:1)){const v=[a,b,d],shade=.72+.28*Math.abs(a[1]),col=c.map(x=>x*shade);m.tri(...v,col,1);}
 }else if(kind==='spark'){
  const v=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(let a of [0,1])for(let b of [2,3])for(let d of [4,5])m.tri(v[a],v[b],v[d],c,1);
 }else if(kind==='fragment'){m.hull(-.5,.5,.26,.12,.15,.06,[0,0,0],c);m.box([.05,.12,0],[.4,.08,.35],c)}
 else throw Error('Unknown combat effect '+kind);
 return m.result();
}
