// Render-only, explicit event replay. Never call the reducer, draw gameplay RNG or apply damage.
import {buildShip,buildCelestial,starfield,buildNebula,combatEffectGeometry,rng} from './geometry.mjs';
import {WEAPON_STYLES,addWeaponObjects,sampleWeaponShot,impactRecoil,sampleHullWear,sampleSubsystemOutage} from './weapon-fx.mjs';
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const other=a=>a==='player'?'enemy':'player';
const clone=x=>JSON.parse(JSON.stringify(x));
const sameHealth=(a,b)=>['hull','hullMax','shield','shieldMax','status'].every(k=>a[k]===b[k]);
const roles=['player','enemy'];
const states=['active','destroyed','retreated'];
const kinds=['scan','shot','evade','brace','repair','recharge','interrupt','destroy','retreat','message'];
const durations={scan:720,shot:1180,evade:650,brace:650,repair:780,recharge:780,interrupt:750,destroy:1300,retreat:1400,message:650};
const weapons={energy:{colour:0xa1d8f3,projectile:false},laser:{colour:0x83fff2,projectile:false},pulse:{colour:0xff9257,projectile:false},ion:{colour:0xb399ff,projectile:false},rail:{colour:0xffdf9b,projectile:true},torpedo:{colour:0xff8650,projectile:true}};
function validateState(s){for(let side of roles){let v=s?.[side];if(!v||!Number.isFinite(v.hull)||!Number.isFinite(v.shield)||!Number.isFinite(v.hullMax)||!Number.isFinite(v.shieldMax)||v.hullMax<=0||v.shieldMax<0||v.hull<0||v.hull>v.hullMax||v.shield<0||v.shield>v.shieldMax||!states.includes(v.status))throw Error('Invalid combat snapshot: '+side)}}
export function compileReplay(input){
 const {initial,events}=clone(input);validateState(initial);if(!Array.isArray(events)||events.length===0||events.length>100)throw Error('Expected 1–100 ordered events');
 let state=initial,t=0;const beats=[];
 for(let [index,e] of events.entries()){
  if(!kinds.includes(e.kind)||!roles.includes(e.actor)||typeof e.text!=='string'||!e.text.trim())throw Error('Invalid event '+index);
  if(e.kind==='shot'&&(!Object.hasOwn(weapons,e.weapon)||!['hit','miss','absorbed'].includes(e.outcome)))throw Error('Shot needs explicit weapon and outcome');
  if(e.weaponId!==undefined&&(e.kind!=='shot'||e.actor!=='player'||!Object.hasOwn(WEAPON_STYLES,e.weaponId)))throw Error('Unknown live player weapon '+e.weaponId);
  if(e.targetSystem!==undefined&&(e.kind!=='shot'||e.outcome!=='hit'||!['weapons','engines','shields','bridge','reactor','life_support','medbay','cargo'].includes(e.targetSystem)))throw Error('Invalid combat subsystem effect');
  if(e.systemDisabled!==undefined&&(e.systemDisabled!==true||!e.targetSystem))throw Error('Invalid subsystem disable cue');
  if(state[e.actor].status!=='active'&&e.kind!=='message')throw Error('Inactive actor '+index);
  const after=e.after??state;validateState(after);
  for(let side of roles){if(after[side].hullMax!==state[side].hullMax||after[side].shieldMax!==state[side].shieldMax)throw Error('Maxima changed in replay');if(state[side].status!=='active'&&!sameHealth(after[side],state[side]))throw Error('Inactive ship changed');}
  if(e.kind==='shot'){
   const a=state[other(e.actor)],b=after[other(e.actor)];
   if(e.targetSystem&&b.hull>=a.hull)throw Error('Subsystem damage requires an actual hull hit');
   if(a.status!=='active'||a.hull===0||state[e.actor].hull===0)throw Error('Shot from or at inactive hull');
   if(after[e.actor].hull!==state[e.actor].hull||after[e.actor].shield!==state[e.actor].shield||b.hull>a.hull||b.shield>a.shield)throw Error('Shot changes inconsistent with snapshots');
   if(e.outcome==='miss'&&(b.hull!==a.hull||b.shield!==a.shield))throw Error('Miss cannot deal damage');
   if(e.outcome==='absorbed'&&(b.hull!==a.hull||b.shield>=a.shield))throw Error('Absorbed shot must reduce shield only');
  }
  for(let side of roles){if(after[side].status!==state[side].status&&!(side===e.actor&&((e.kind==='destroy'&&after[side].status==='destroyed'&&after[side].hull===0)||(e.kind==='retreat'&&after[side].status==='retreated'))))throw Error('Status change requires explicit terminal event');}
  if(e.kind==='destroy'&&(state[e.actor].hull!==0||after[e.actor].status!=='destroyed'))throw Error('Destruction must follow authoritative zero hull');
  if(e.kind==='retreat'&&(state[e.actor].hull===0||after[e.actor].status!=='retreated'))throw Error('Retreat requires explicit final state');
  if(['scan','evade','brace','interrupt','message','retreat','destroy'].includes(e.kind))for(let side of roles)if(after[side].hull!==state[side].hull||after[side].shield!==state[side].shield)throw Error('Non-damage beat changed health');
  if(['repair','recharge'].includes(e.kind)){if(!sameHealth(after[other(e.actor)],state[other(e.actor)])||after[e.actor].hull<state[e.actor].hull||after[e.actor].shield<state[e.actor].shield)throw Error('Invalid restoration')}
  const duration=durations[e.kind],impact=e.kind==='shot'?.58:e.kind==='destroy'?.28:e.kind==='retreat'?.98:.5;
  beats.push({...e,index,start:t,end:t+duration,duration,impact,before:state,after});state=after;t+=duration;
 }
 return {initial,beats,duration:t,final:state};
}
const basePos={player:[-5.1,-.12,.65],enemy:[5.1,.12,-.65]},baseRot={player:[0,-.08,0],enemy:[0,Math.PI-.08,0]};
const off=[0,-100,0];
function object(name,geometry,position=off,rotation=[0,0,0],scale=0){return {name,geometry,position,rotation,scale}}
export function createCombatScene({seed=2187,enemy={id:'raider',archetype:'raider',name:'Gnash'},replay}={}){
 const compiled=compileReplay(replay),objects=[],slots={};
 const add=(name,geometry,pos,rot,scale)=>{slots[name]=objects.length;objects.push(object(name,geometry,pos,rot,scale))};
 add('player',buildShip({seed,id:'wayfarer',archetype:'wayfarer'}),basePos.player,baseRot.player,.94);
 add('enemy',buildShip({seed,...enemy}),basePos.enemy,baseRot.enemy,.94);
 add('distant planet',buildCelestial({seed,id:'combat-horizon',kind:'terrestrial',radius:6.5,detail:3}),[-19,-8,-23],[0,0,0],1);
 for(let [name,w] of Object.entries(weapons))add('weapon:'+name,combatEffectGeometry(w.projectile?'projectile':'beam',w.colour));
 // Specific 12-weapon visuals and deterministic battle-scar meshes, instantiated once.
 addWeaponObjects(add);
 add('shield',combatEffectGeometry('shield',0x69e5ff));add('scan',combatEffectGeometry('scan',0x88ffca));add('repair',combatEffectGeometry('shield',0x8bffc3));add('flash',combatEffectGeometry('flash',0xffe8b0));
 for(let i=0;i<9;i++)add('fireball:'+i,combatEffectGeometry('fireball',[0xe75a29,0xff9a43,0xffcb70][i%3]));
 for(let i=0;i<12;i++)add('spark:'+i,combatEffectGeometry('spark',i%3?0xffa343:0xffe6af));
 for(let i=0;i<8;i++)add('fragment:'+i,combatEffectGeometry('fragment',i%2?0x687d85:0x9d7751));
 const rand=rng(`${seed}:battle-effects`),directions=Array.from({length:20},()=>{let v=[rand()*2-1,rand()*2-1,rand()*2-1],d=Math.hypot(...v)||1;return v.map(x=>x/d)});
 return {seed,mode:'combat',objects,stars:starfield(seed),nebula:buildNebula(`${seed}:combat`),camera:{eye:[1.1,9.4,24.4],target:[0,0,0],height:10.5},description:`Wayfarer versus ${enemy.name??enemy.id} · authoritative combat event replay`,profile:{family:'Tactical replay'},composition:'combat',combat:{compiled,slots,directions,enemyName:enemy.name??enemy.id}};
}
function beamRotation(a,b){const v=b.map((x,i)=>x-a[i]);const d=Math.hypot(...v)||1;return {rotation:[0,-Math.atan2(v[2],v[0]),Math.asin(clamp(v[1]/d,-1,1))],length:d}}
export function sampleCombat(scene,time){
 const {compiled,slots,directions}=scene.combat;const t=clamp(Number.isFinite(time)?time:0,0,compiled.duration),finished=t>=compiled.duration;
 const beat=compiled.beats.find(b=>t<b.end)??compiled.beats.at(-1),p=clamp((t-beat.start)/beat.duration),state=finished?compiled.final:t>=beat.start+beat.duration*beat.impact?beat.after:beat.before;
 const transforms=scene.objects.map(o=>({position:o.position.slice(),rotation:o.rotation.slice(),scale:o.scale}));
 const set=(name,pos,rot,scale)=>{transforms[slots[name]]={position:pos.slice(),rotation:rot.slice(),scale}};
 const pos=Object.fromEntries(roles.map(side=>[side,basePos[side].slice()]));const rot=Object.fromEntries(roles.map(side=>[side,baseRot[side].slice()]));
 for(let side of roles){if(beat.before[side].status!=='active'||finished&&state[side].status!=='active'){set(side,off,baseRot[side],0);continue}
  if(!finished&&beat.kind==='evade'&&side===beat.actor){pos[side][1]+=Math.sin(Math.PI*p)*1.6;pos[side][2]+=Math.sin(Math.PI*p)*.9;rot[side][2]+=.28*Math.sin(2*Math.PI*p)}
  if(!finished&&beat.kind==='retreat'&&side===beat.actor){pos[side][0]+=(side==='player'?-1:1)*p*p*14;rot[side][1]+=(side==='player'?1:-1)*Math.PI*Math.min(1,p*3)}
  if(!finished&&beat.kind==='shot'&&side===beat.actor&&p<.45)pos[side][0]+=(side==='player'?-1:1)*Math.sin(p/.45*Math.PI)*.23;
  if(!finished&&beat.kind==='shot'&&side!==beat.actor&&p>=beat.impact&&beat.outcome==='miss'){pos[side][1]+=Math.sin((p-beat.impact)/(.42)*Math.PI)*1.1;rot[side][2]+=.15*Math.sin((p-beat.impact)/.42*Math.PI)}
  if(!finished){
   const recoil=impactRecoil(beat,p,side);
   if(recoil){pos[side][0]+=recoil.x;pos[side][1]+=recoil.y;rot[side][2]+=recoil.roll}
  }
  if(!finished&&beat.kind==='destroy'&&side===beat.actor&&p>=beat.impact){set(side,off,baseRot[side],0);continue}
  set(side,pos[side],rot[side],.94);
  sampleHullWear(side,state[side],pos[side],set);
 }
 const impact=basePos[other(beat.actor)],actor=pos[beat.actor],target=pos[other(beat.actor)];
 function burst(center,strength,k,fragments=false){if(k<0||k>1)return;const grow=Math.sin(Math.PI*k);set('flash',center,[0,k*2,0],Math.max(0,grow*strength*.65));for(let i=0;i<(fragments?9:4);i++){let v=directions[i],radius=strength*(.18+k*.8),shift=v.map(x=>x*radius);set('fireball:'+i,center.map((x,j)=>x+shift[j]),[k,i,k*2],Math.max(0,grow*strength*(.23+.09*(i%3))))}for(let i=0;i<12;i++){let v=directions[i];set('spark:'+i,center.map((x,j)=>x+v[j]*(.15+k*strength*3)),[0,0,0],.09*(1-k)+.018)}if(fragments)for(let i=0;i<8;i++){let v=directions[12+i];set('fragment:'+i,center.map((x,j)=>x+v[j]*(.5+k*5)),[k*(i+1),k*3,i+k],.18+.13*(i%3));}}
 // Leave cold wreck fragments at the last destroyed hull after the explosion.
 const wreck=compiled.beats.filter(b=>b.kind==='destroy'&&b.end<=t).at(-1);
 if(wreck&&(finished||beat.kind!=='destroy'))for(let i=0;i<8;i++){let v=directions[12+i],center=basePos[wreck.actor];set('fragment:'+i,center.map((x,j)=>x+v[j]*5.5),[i*.7,3,i+1],.18+.13*(i%3))}
 if(!finished){if(beat.kind==='shot'){
  const w=weapons[beat.weapon],sign=beat.actor==='player'?1:-1,a=[actor[0]+sign*2.7,actor[1]+.38,actor[2]],b=[target[0]-sign*1.45,target[1]+(beat.outcome==='miss'?1.8:.1),target[2]];
  const aim=beamRotation(a,b);
  if(beat.weaponId&&WEAPON_STYLES[beat.weaponId])sampleWeaponShot(beat,p,actor,target,set,beamRotation);
  else if(p>.13&&p<beat.impact){let f=clamp((p-.13)/(beat.impact-.13));if(w.projectile)set('weapon:'+beat.weapon,lerp(a,b,f),aim.rotation,.9);else{const end=lerp(a,b,Math.min(1,f*2.8));const r=beamRotation(a,end);set('weapon:'+beat.weapon,lerp(a,end,.5),r.rotation,r.length)}}
  if(p>=beat.impact&&beat.outcome!=='miss'){
   let k=(p-beat.impact)/(1-beat.impact),prev=beat.before[other(beat.actor)],next=beat.after[other(beat.actor)];
   if(next.shield<prev.shield)set('shield',target,[0,0,0],2.15+.33*Math.sin(Math.PI*k));
   if(next.hull<prev.hull)burst([impact[0]-sign*1.1,impact[1]+.2,impact[2]],.62,k);
   sampleSubsystemOutage(beat,p,target,set);
  }
 }else if(beat.kind==='scan')set('scan',target,[0,0,p*.5],1.3+1.7*p);
 else if(beat.kind==='recharge'||beat.kind==='brace'||beat.kind==='repair')set(beat.kind==='repair'?'repair':'shield',actor,[0,0,0],1.8+.5*Math.sin(Math.PI*p));
 else if(beat.kind==='destroy'&&p>=beat.impact)burst(actor,1.8,(p-beat.impact)/(1-beat.impact),true);
 else if(beat.kind==='interrupt')set('scan',actor,[0,0,Math.PI*.25],1.1+Math.sin(Math.PI*p)*.5);
 }
 return {time:t,progress:t/compiled.duration,index:beat.index,kind:beat.kind,text:finished?'Replay complete. '+beat.text:beat.text,state:clone(state),transforms,finished};
}
// Explicit fixtures, NOT game outcomes. Integration must supply resolved events from engine.
export function combatPreset(name='victory'){
 const initial={player:{hull:30,hullMax:30,shield:4,shieldMax:4,status:'active'},enemy:{hull:12,hullMax:12,shield:2,shieldMax:2,status:'active'}};
 let state=clone(initial),events=[];const add=(kind,actor,text,changes={},extra={})=>{for(let side of roles)if(changes[side])Object.assign(state[side],changes[side]);events.push({kind,actor,text,...extra,after:clone(state)})};
 const shot=(actor,weapon,outcome,text,changes={})=>add('shot',actor,text,changes,{weapon,outcome});
 if(name==='victory'){add('scan','player','Nia: Target acquired. Marking the raider.');shot('player','laser','hit','Pulse laser: 2 shield and 5 hull damage.',{enemy:{shield:0,hull:7}});shot('enemy','pulse','absorbed','Raider fire: 4 damage absorbed by shields.',{player:{shield:0}});shot('player','rail','hit','Rail shot: 7 hull damage. Enemy hull is zero.',{enemy:{hull:0}});add('destroy','enemy','Raider destroyed.',{enemy:{status:'destroyed'}})}
 else if(name==='defence'){add('brace','player','Brace for impact.');shot('enemy','pulse','absorbed','Enemy pulse absorbed: 3 shield damage.',{player:{shield:1}});add('recharge','player','Shield recharge: 3 points restored.',{player:{shield:4}});add('evade','player','Mara: Evasive manoeuvre.');shot('enemy','rail','miss','Enemy rail shot misses.');shot('player','ion','hit','Ion hit: 2 shield and 1 hull damage.',{enemy:{shield:0,hull:11}});add('interrupt','enemy','Enemy weapon intent interrupted. No shot fired.')}
 else if(name==='retreat'){shot('enemy','torpedo','hit','Torpedo: 4 shield and 3 hull damage.',{player:{shield:0,hull:27}});add('retreat','player','Wayfarer retreats successfully.',{player:{status:'retreated'}})}
 else if(name==='enemy-flee'){shot('player','rail','hit','Rail shot: 2 shield and 9 hull damage.',{enemy:{shield:0,hull:3}});add('retreat','enemy','Enemy disengages and escapes.',{enemy:{status:'retreated'}})}
 else if(name==='defeat'){initial.player.hull=4;initial.player.shield=0;state=clone(initial);shot('enemy','torpedo','hit','Torpedo: 4 hull damage. Wayfarer hull is zero.',{player:{hull:0}});add('destroy','player','Wayfarer destroyed.',{player:{status:'destroyed'}})}
 else if(name==='repair'){shot('enemy','pulse','hit','Enemy shot: 4 shield and 2 hull damage.',{player:{shield:0,hull:28}});add('repair','player','Ivo: Emergency repairs complete. No hull change.');add('recharge','player','Shield recharge: 2 points.',{player:{shield:2}});shot('player','laser','hit','Laser hit: 2 shield and 4 hull damage.',{enemy:{shield:0,hull:8}})}
 else throw Error('Unknown combat preset');return {initial,events};
}
