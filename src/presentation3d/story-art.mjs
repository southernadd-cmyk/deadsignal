// Render-only geometry additions. All equipment/status indicators refer to the player ship.
// Generic set props never represent collected evidence or completed actions.
import {MeshBuilder,rgb,buildShip,buildCelestial} from './geometry.mjs';
import {WEAPON_STYLES,wearLevel} from './weapon-fx.mjs';
const steel=rgb(0x82939a),dark=rgb(0x263640),paper=rgb(0xd4cbb1),amber=rgb(0xe3a657),teal=rgb(0x62d8c4),red=rgb(0xd85d4f);
export function storyArtObjects(d){
 const objects=[];
 const add=(name,b,position=[0,0,0],scale=1,rotation=[0,0,0])=>objects.push({name,geometry:b.result(),position,scale,rotation});
 const box=(b,p,size,c,e=0)=>b.box(p,size,c,e);
 const book=(b,x,y,z)=>{box(b,[x,y,z],[.65,.08,.45],dark);box(b,[x,y+.055,z],[.61,.04,.41],paper);for(let i=0;i<5;i++)box(b,[x,y+.08,z-.14+i*.065],[.43,.008,.012],steel);};
 const rack=(b,x,z)=>{for(let i=0;i<4;i++){const y=.3+i*.47;box(b,[x,y,z],[1.2,.065,.65],steel);for(let j=0;j<5;j++)box(b,[x-.44+j*.22,y+.19,z],[.16,.31,.46],j%2?paper:dark);}for(let side of [-1,1])box(b,[x+side*.59,1.05,z],[.08,2.1,.68],dark);};
 const b=new MeshBuilder();
 switch(d.art.set){
 case 'departure':
  // Neptune vista, no Earth or other invented destination.
  objects.push({name:'story:neptune',geometry:buildCelestial({seed:d.seed,id:'neptune',kind:'gas',radius:3.3,detail:3}),position:[-5,-3,-9],rotation:[0,.3,0],scale:1});
  for(let i=0;i<16;i++){const t=i*Math.PI/8;box(b,[0,Math.cos(t)*1.2,Math.sin(t)*1.2],[.8,.28,.28],steel);}
  add('story:docking-collar',b,[-3,0,1]);break;
 case 'courier':
  box(b,[0,0,0],[.22,.22,.22],red,.9);box(b,[0,-.25,0],[.16,.35,.16],dark);add('story:distress-lamp',b,[0,1.2,0]);break;
 case 'market':
  box(b,[0,.2,0],[1.15,.4,.8],dark);for(let i=0;i<5;i++)box(b,[-.42+i*.21,.48,0],[.13,.16,.65],steel);
  box(b,[0,.49,.36],[.55,.08,.05],amber);add('story:sample-assembly',b,[0,.08,1.1]);break;
 case 'clinic':
  if(d.episode==='04'){book(b,0,.06,0);add('story:letter',b,[0,1.22,-.5]);}
  else {box(b,[0,.12,0],[.5,.24,.44],dark);box(b,[0,.29,0],[.21,.13,.21],red);add('story:manual-stop',b,[0,1.18,-.5]);}break;
 case 'maintenance':
  for(let x of [-3,-1.5,0,1.5,3])box(b,[x,.47,1.9],[.07,.94,.07],steel);
  box(b,[0,.96,1.9],[6.3,.08,.08],amber);add('story:physical-handrail',b);
  if(d.sceneId==='labyrinth.audit'){const a=new MeshBuilder();book(a,0,0,0);add('story:shift-book',a,[0,1.2,1.1]);}break;
 case 'registry':
  book(b,-.45,.06,0);book(b,.45,.06,0);add('story:registry-records',b,[0,.83,-.35]);break;
 case 'mine':
  for(let i=0;i<6;i++){box(b,[(i-2.5)*.35,.7,0],[.27,1.4,.22],dark);box(b,[(i-2.5)*.35,1.2,.13],[.22,.11,.035],amber,.65);}
  add('story:work-light-bank',b,[2,0,1]);break;
 case 'crossing':
  // Actual contact only. A neutral passage never invents an opponent.
  if(d.combat){const id=d.combat.id,archetype=id.includes('drone')?'drone':id.includes('sentinel')?'sentinel':id.includes('interceptor')?'interceptor':id.includes('salvager')?'salvager':'raider';
   objects.push({name:'story:active-contact:'+id,geometry:buildShip({seed:d.seed,id,archetype}),position:[3.2,.1,-.8],rotation:[0,Math.PI,0],scale:.7});}
  break;
 case 'archive':
  rack(b,-2,-1.5);rack(b,2,-1.5);book(b,0,.06,0);add('story:offline-paper-repository',b,[0,0,.5]);break;
 case 'buoy':
  b.cylinder(-.7,.7,0,0,.9,.12,steel,0,24);b.cylinder(-.85,-.7,0,0,.08,.08,amber,.4);
  add('story:receiving-array',b,[0,1.25,0],1,[0,0,.4]);break;
 case 'controller':
  for(let i=0;i<3;i++){
   const x=(i-1)*1.25;box(b,[x,.5,0],[.95,1,.38],dark);
   const active=i<d.links;box(b,[x,.79,.21],[.55,.12,.045],active?teal:amber,active?.9:.28);
   box(b,[x,.32,.21],[.63,.08,.04],steel);
  }
  // Disabled index is distinct from isolated links.
  box(b,[0,.15,.45],[.34,.12,.22],d.indexDisabled?dark:steel);
  add('story:three-link-controller',b,[0,.05,1.35]);break;
 case 'bridge':
  book(b,0,0,0);add('story:expedition-journal',b,[0,1.23,1.3]);break;
 }
 return objects;
}
export function expeditionDetailObjects(d){
 // Separate foreground ship telemetry object, never scenery damage on unrelated stations.
 const objects=[],b=new MeshBuilder();
 const add=(name,m,position)=>objects.push({name,geometry:m.result(),position,rotation:[0,0,0],scale:1});
 const x0=-2.9,z=2.25;
 box(b,[0,.13,0],[5.8,.26,.52],dark);
 const health=Math.max(0,Math.min(1,d.ship.hull/Math.max(1,d.ship.hullMax)));
 for(let i=0;i<12;i++)box(b,[-2.55+i*.22,.28,0],[.16,.055,.28],i<Math.ceil(health*12)?teal:dark,i<Math.ceil(health*12)?.55:0);
 const style=WEAPON_STYLES[d.ship.weapon];
 for(let i=0;i<(style?.lanes??1);i++)box(b,[.5+i*.16,.3,0],[.11,.1,.35],style?rgb(style.colour):steel,.18);
 if(d.ship.utility)box(b,[1.5,.33,0],[.32,.15,.35],steel);
 d.ship.upgrades.forEach((_,i)=>box(b,[2+i*.3,.33,0],[.23,.15,.35],amber));
 add('expedition:equipment:'+JSON.stringify([d.ship.weapon,d.ship.utility,d.ship.upgrades]),b,[0,-.9,z]);
 const wear=wearLevel(d.ship.hull,d.ship.hullMax);
 for(let i=0;i<wear;i++){const m=new MeshBuilder();box(m,[0,0,0],[.13,.08,.24],red,.55);add('expedition:wear:'+i,m,[x0+i*.17,-.5,z]);}
 for(const [i,room] of d.ship.fires.entries()){const m=new MeshBuilder();box(m,[0,0,0],[.08,.08,.12],red,1);add('expedition:fire:'+room,m,[-2+i*.15,-.5,z]);}
 for(const [i,room] of d.ship.breaches.entries()){const m=new MeshBuilder();box(m,[0,0,0],[.08,.08,.12],amber,.8);add('expedition:breach:'+room,m,[.1+i*.15,-.5,z]);}
 return objects;
}
