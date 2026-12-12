// Render-only scene adapter. Never selects dialogue, applies outcomes or modifies GameState.
import {MeshBuilder,rgb,rng,hash,starfield,buildShip,buildStation,buildDerelict,buildDebris,buildAsteroid,buildCelestial,buildMiningRig,buildNebula,buildRings} from './geometry.mjs';
import {encounterStages,narrativeSamples,cinematicSamples} from './narrative-catalog.mjs';
export {encounterStages,narrativeSamples,cinematicSamples};
const roomKinds=['bridge','workshop','mess','quarters','memorial','cargo','clinic','cryopod','lab','reactor','life_support','engines','shields','weapons','market','tribunal','council','archive','signal','relay'];
const outerKinds=['wreck','frozen','cargo_field','antenna_field','hangar','courier','unfinished','evidence','tether','capsule','shuttle','lifeboat','mining','beacon','platform','drydock','convoy','checkpoint','nebula','moon','ring','hostile','drone','sentinel','station_vista','wayfarer'];
export const NARRATIVE_STAGES=[...roomKinds,...outerKinds];
const colours={steel:0x718b92,deck:0x46565e,black:0x101e29,trim:0xd3a45e,teal:0x55dbce,red:0xe07e55,white:0xc6d4d2,green:0x91c8a1};
const looks={mara:[0xb56b43,0xe5b497,0x668b9f],ivo:[0x23292c,0xd3a57e,0xe5b342],nia:[0x211b20,0x8b5239,0x546b82],elias:[0xa0a6a4,0xd7b69a,0xa3c6be],sana:[0x292830,0xc99f84,0x427fa0],tomas:[0x604432,0xb58363,0xc88c4a],vesper:[0x403348,0xd4ad9c,0x967dba],rafi:[0x29272b,0xb48061,0x5f9d8d],amara:[0x704235,0xa66d51,0x8d9ba8],dax:[0x443b32,0xe0b493,0xa06a57],lyra:[0xbaa18b,0xe7c4ab,0x91a8a0],kit:[0x514b57,0xc59b80,0x7388bf]};
const format=s=>s.replaceAll('_',' ');
function createRoom(stage,seed,cast){
 const r=rng(`${seed}:${stage}:set`),m=new MeshBuilder(),floor=new MeshBuilder(),objects=[],pal=['clinic','cryopod'].includes(stage)?[0x566d70,0x8fa5a5]:['tribunal','council','archive'].includes(stage)?[0x4b4655,0x79798b]:['engines','reactor','weapons','workshop'].includes(stage)?[0x494b48,0x867c67]:['market','cargo','mess','quarters'].includes(stage)?[0x534e43,0x8c8779]:[0x46565e,0x718b92],tone=rgb(pal[0]),steel=rgb(pal[1]),black=rgb(colours.black),trim=rgb(colours.trim),teal=rgb(colours.teal),red=rgb(colours.red),white=rgb(colours.white),green=rgb(colours.green);
 const box=(x,y,z,w,h,d,c,e=0)=>m.box([x,y,z],[w,h,d],c,e);const cyl=(x0,x1,y,z,a,b,c,e=0)=>m.cylinder(x0,x1,y,z,a,b,c,e,16);
 const panel=(x,z,w=1.2,live=true)=>{box(x,.46,z,w,.92,.58,black);box(x,1.03,z-.08,w,.23,.4,steel);box(x,1.16,z-.08,w*.86,.05,.34,live?teal:black,live?.65:0);for(let k=0;k<4;k++)box(x-w*.3+k*w*.2,1.15,z+.12,.08,.035,.08,k%2?trim:white,.25);};
 const crate=(x,z,w=1,h=.65,d=.86)=>{box(x,h/2,z,w,h,d,steel);for(let dx of [-.34,.34])box(x+dx*w,h*.5,z,w*.10,h+.04,d+.035,black);box(x,h*.65,z+d/2+.015,w*.36,.13,.028,trim);};
 const bed=(x,z)=>{box(x,.23,z,1.2,.46,2,black);box(x,.55,z,1.10,.18,1.85,white);box(x,.68,z-.62,.88,.12,.47,green);box(x,.28,z-.95,1.24,.55,.10,steel)};
 const seat=(x,z)=>{box(x,.28,z,.55,.56,.55,black);box(x,.65,z,.62,.17,.61,steel);box(x,.91,z-.25,.62,.55,.10,black)};
 const tube=(x,z,live=true)=>{box(x,.22,z,1.38,.44,.95,black);cyl(x-.6,x+.6,.82,z,.46,.46,steel);cyl(x+.60,x+.66,.82,z,.38,.38,live?teal:black,live?.52:0);for(let a of [-.46,.46])box(x+a,.80,z,.13,1.19,1.13,black);};
 const wallPanel=(x,w,lit=true)=>{box(x,1.75,-2.48,w,2.22,.16,black);box(x,1.80,-2.37,w*.84,1.66,.05,lit?rgb(0x264c5b):black,lit?.25:0);for(let k=0;k<6;k++)box(x-w*.31+k*w*.12,1.2+r()*.9,-2.33,w*.06,.04,.025,lit?teal:steel,lit?.5:0);};
 // Thick floor, modular bulkheads, structural ribs and emissive light fittings. Open front for an isometric shot.
 for(let i=0;i<12;i++)for(let j=0;j<8;j++){let x=(i-5.5)*.72,z=(j-3.5)*.68;floor.box([x,-.24,z],[.72,.40,.68],black);floor.box([x,0,z],[.707,.065,.667],(i+j)%3===0?steel:tone);}objects.push({name:'narrative stage base',geometry:floor.result(),position:[0,0,0],rotation:[0,0,0],scale:1});
 for(let i=0;i<12;i++){let x=(i-5.5)*.724;box(x,.17,-2.63,.72,.28,.20,trim);for(let j=0;j<5;j++)box(x,.30+j*.58,-2.78,.72,.57,.20,(i+j)%3===0?tone:steel)}
 for(let x of [-4.2,-2.85,-1.42,0,1.42,2.85,4.2]){box(x,1.5,-2.53,.15,3,.27,black);box(x,2.87,-2.44,.43,.12,.23,trim,.28)}
 for(let x of [-4.25,4.25]){for(let i=0;i<8;i++){let z=(i-3.5)*.68;box(x,.42,z,.25,.84,.67,steel);box(x,.89,z,.30,.10,.67,trim);}}
 for(let x of [-3.2,0,3.2])box(x,2.77,-2.28,1.8,.09,.11,white,.82);
 // Three floor strips create a visible walkable passage, with seed-dependent hazard strip spacing.
 for(let i=0;i<8;i++)box(-3.75+i*1.05,.048,2.32,.38,.012,.10,trim,.12);
 switch(stage){
 case'bridge':for(let x of [-2.75,0,2.75]){wallPanel(x,2.45);panel(x,-1.35,1.65);seat(x,-.1)}panel(0,1.3,1.1);break;
 case'mess':for(let x of [-2,2]){box(x,.63,0,2.6,.16,1.18,steel);box(x,.32,0,.4,.6,.4,black);for(let z of [-1.02,1.02])for(let d of [-.72,.72])seat(x+d,z);for(let k of [-.6,0,.6])box(x+k,.76,0,.28,.06,.25,white)}wallPanel(0,2.2,false);break;
 case'quarters':for(let x of [-2.7,0,2.7]){bed(x,-.7);box(x+1,1.12,-1.8,.58,2.24,.7,black);box(x+1,.94,-1.42,.25,.05,.03,trim)}break;
 case'memorial':wallPanel(0,5.9,false);for(let i=0;i<12;i++)for(let j=0;j<3;j++)box((i-5.5)*.42,1.10+j*.36,-2.27,.31,.12,.035,trim,.28);for(let x of [-2.4,0,2.4])box(x,.18,-.25,.46,.36,.46,steel);break;
 case'clinic':case'cryopod':for(let x of [-2.5,2.5]){bed(x,.1);panel(x,-1.7,.8);box(x+.84,.9,.1,.25,1.8,.35,steel)}if(stage==='cryopod'){tube(0,0,false);box(0,1.28,0,1.25,.12,.60,teal,.28);panel(0,-1.5,.9)}else{panel(0,-.6,1.55);crate(0,1.35,.85,.48,.65)}break;
 case'cargo':case'market':for(let i=0;i<3;i++)for(let j=0;j<2;j++)crate(-2.75+i*2.75,-1.42+j*1.75,1.22,.5+r()*.5,1);if(stage==='market'){panel(0,1.50,1.9);wallPanel(0,2.4)}break;
 case'tribunal':case'council':{let count=stage==='tribunal'?3:5;box(0,.65,-.4,4.8,.23,1.3,steel);box(0,.32,-.4,.6,.64,1.1,black);for(let i=0;i<count;i++)seat((i-(count-1)/2)*.95,-1.5);for(let x of [-1.6,0,1.6])seat(x,1);wallPanel(0,4.2);break;}
 case'archive':case'lab':case'signal':case'relay':for(let x of [-2.75,2.75])for(let i=0;i<3;i++){box(x,1.12,-1.6+i*1.28,.8,2.24,.82,black);for(let k=0;k<7;k++)box(x,.40+k*.23,-1.14+i*1.28,.57,.045,.04,stage==='relay'?steel:teal,stage==='relay'?0:.4)}wallPanel(0,3.1,stage!=='relay');panel(0,-.75,1.8,stage!=='relay');if(stage==='lab')tube(0,1.5,true);else if(stage==='signal'){for(let i=0;i<23;i++){let h=.05+Math.abs(Math.sin(i*.55))*Math.exp(-Math.pow((i-11)/7,2))*.74;box((i-11)*.095,1.58+h*.5,-2.26,.065,h,.04,teal,.8)}}break;
 default: // Engineering variants are distinguished by functional hardware, not a recolour.
  if(stage==='workshop'){for(let x of [-2.3,2.3]){box(x,.68,-.6,2.3,.2,.8,steel);box(x,.32,-.6,1.9,.64,.6,black);for(let i=0;i<5;i++)box(x-0.8+i*.38,.84,-.5,.18,.12,.35,i%2?trim:steel)}crate(-2,1.4);panel(2,1.2)}
  else if(stage==='engines'||stage==='shields'){for(let z of [-1.5,.2,1.45]){cyl(-3.4,1.1,.82,z,.62,.46,steel);cyl(-3.55,-3.4,.82,z,.41,.41,teal,.65);for(let x of [-2.4,-.8,.55])box(x,.84,z,.16,1.38,1.33,black)}panel(2.75,0,1.3)}
  else if(stage==='weapons'){for(let z of [-1.3,1]){cyl(-2.3,2.7,.9,z,.37,.22,steel);box(-1,.48,z,2,.96,1.2,black);for(let x of [-.6,.4,1.4])box(x,.9,z,.12,.95,.95,trim)}panel(-3.2,0,1)}
  else {for(let x of [-2.5,0,2.5]){tube(x,-.6,stage!=='reactor'||x!==0);box(x,.16,1.2,1.4,.32,.85,steel)}panel(0,1.2,1.1);for(let x of [-2.5,0,2.5])box(x,2.3,-1.7,.18,.18,1.2,trim);}
 }
 objects.push({name:'narrative stage '+stage,geometry:m.result(),position:[0,0,0],rotation:[0,0,0],scale:1});
 // A character is only shown when the caller explicitly provides a conscious cast member.
 for(let [i,c] of cast.slice(0,4).entries()){let b=new MeshBuilder(),[hair,skin,suit]=(looks[c.id]??[0x45413f,0xc3977a,0x71878e]).map(rgb),x=(i-(Math.min(cast.length,4)-1)/2)*1.3,z=1.62;const q=(a,s,col)=>b.box(a,s,col);for(let dx of [-.15,.15]){q([dx,.29,0],[.23,.54,.25],suit);q([dx,.08,.075],[.25,.16,.36],black)}q([0,.85,0],[.59,.55,.34],suit);q([0,1.12,0],[.19,.14,.20],skin);q([0,1.32,0],[.34,.35,.32],skin);q([0,1.49,-.035],[.36,.13,.35],hair);q([0,1.34,-.16],[.35,.23,.08],hair);
 // Voxel portrait detailing: front is +Z. Keep all features geometric and independent of textures.
 const shade=skin.map(v=>v*.78),faceLight=skin.map(v=>Math.min(1,v*1.12)),eyeWhite=rgb(0xd6dad1),eyeDark=rgb(0x263c45);
 for(let side of [-1,1]){q([side*.092,1.355,.166],[.086,.038,.016],shade);q([side*.092,1.353,.177],[.064,.025,.009],eyeWhite);q([side*.087,1.352,.184],[.026,.027,.012],eyeDark);q([side*.091,1.397,.172],[.090,.021,.016],hair);q([side*.180,1.30,.005],[.052,.09,.085],skin);}
 q([0,1.302,.181],[.055,.074,.055],faceLight);q([0,1.247,.172],[.098,.021,.015],shade);q([0,1.232,.164],[.079,.014,.012],faceLight);
 if(['mara','sana','vesper','amara','lyra','kit'].includes(c.id)){q([-.13,1.425,.145],[.13,.10,.07],hair);q([-.154,1.34,.065],[.059,.22,.19],hair);q([.162,1.39,.04],[.05,.16,.22],hair);if(c.id==='mara'||c.id==='sana')q([0,1.20,-.175],[.22,.28,.17],hair)}else{q([-.11,1.475,.145],[.13,.07,.07],hair);q([.085,1.49,.14],[.13,.05,.06],hair);}
 if(c.id==='ivo'||c.id==='lyra'){for(let side of [-1,1]){q([side*.092,1.381,.188],[.10,.012,.018],black);q([side*.092,1.328,.188],[.10,.012,.018],black);for(let dx of [-.045,.045])q([side*.092+dx,1.354,.188],[.011,.053,.018],black);}q([0,1.358,.19],[.058,.012,.016],black)}
 if(['elias','tomas','dax'].includes(c.id))q([0,1.195,.12],[.19,.07,.075],hair);
 q([0,.88,.181],[.035,.40,.027],black);for(let side of [-1,1]){q([side*.21,1.06,.181],[.13,.065,.028],black);q([side*.23,.72,.181],[.12,.11,.026],suit.map(v=>v*.7));}
for(let side of [-1,1]){const dx=side*.38,arm=new MeshBuilder();arm.box([0,-.13,0],[.18,.29,.22],suit);arm.box([0,-.35,.025],[.16,.19,.19],suit);arm.box([0,-.48,.035],[.15,.13,.18],skin);arm.box([0,-.41,.13],[.13,.045,.025],black);objects.push({name:'limb:'+c.id+':'+side,geometry:arm.result(),position:[x+dx,1.07,z],rotation:[0,0,side*.07],scale:1});}q([.15,.95,.181],[.09,.06,.025],trim);objects.push({name:'cast:'+c.id,geometry:b.result(),position:[x,0,z],rotation:[0,0,0],scale:1});}
 return {objects,camera:{eye:[6.5,6.1,15.8],target:[0,.55,0],height:10.5},stars:{positions:[],colors:[],sizes:[]}};
}
function createExterior(stage,seed){const r=rng(`${seed}:${stage}:exterior`),objects=[],add=(name,geometry,position=[0,0,0],scale=1,rotation=[0,0,0])=>objects.push({name,geometry,position,scale,rotation}),ship=(id,archetype,pos,scale=1,rotation=[0,0,0])=>add(id,buildShip({seed,id,archetype}),pos,scale,rotation),body=(id,kind,radius,pos)=>add(id,buildCelestial({seed,id,kind,radius,detail:3}),pos),station=(id,pos,scale=1,abandoned=false)=>add(id,buildStation(`${seed}:${id}`,{abandoned}),pos,scale,[.08,.2,.1]);let nebula;
 const capsule=(id,pos,scale=1)=>{let m=new MeshBuilder();m.hull(-1.05,.72,.48,.44,.43,.42,[0,0,0],rgb(0xb3a68c));m.hull(.72,1.13,.43,.42,.19,.21,[0,0,0],rgb(0x647b82));m.cylinder(-1.24,-1.03,0,0,.35,.35,rgb(0x243a45));m.box([.24,.42,0],[.57,.07,.47],rgb(0x324c5b),.25);m.box([-.4,.46,0],[.10,.05,.40],rgb(0xdf9a3f));add(id,m.result(),pos,scale,[.18,.3,.1])};
 const debris=(n=12)=>{for(let i=0;i<n;i++){let a=i/n*Math.PI*2,rad=3.4+r()*2;add('debris '+i,buildDebris(`${seed}:${stage}:${i}`),[Math.cos(a)*rad,(r()-.5)*2.2,Math.sin(a)*rad-1],.20+r()*.40,[r()*3,r()*3,r()*3])}};
 const beacon=(id,pos,live=true)=>{let m=new MeshBuilder();m.box([0,0,0],[.62,1.4,.65],rgb(0x72838c));m.box([0,.82,0],[.13,.7,.13],rgb(0x98a8a6));m.box([0,1.27,0],[.26,.21,.26],rgb(live?0x6fe6d1:0x24313c),live?.8:0);for(let s of [-1,1]){m.box([s*.65,.16,0],[.72,.08,.54],rgb(0x2c556a));m.box([s*.33,.16,0],[.38,.12,.12],rgb(0xb69a67))}add(id,m.result(),pos,1,[.1,r()*.3,.2])};
 switch(stage){
 case'wayfarer':ship('wayfarer','wayfarer',[0,0,0],1.2,[0,-.25,0]);break;
 case'station_vista':station('distant station',[-2.9,.3,-2],.9);ship('wayfarer','wayfarer',[2.6,-1,2],.56);body('planet','terrestrial',3.3,[-7,-2,-8]);break;
 case'wreck':case'frozen':case'cargo_field':case'evidence':case'tether':add('wreck',buildDerelict(`${seed}:main`),[stage==='tether'?-2.9:0,0,0],stage==='tether'?.65:1.12,[.17,-.2,.13]);if(stage==='tether'){add('second wreck',buildDerelict(`${seed}:second`),[3,0,0],.65,[.2,.4,0]);let m=new MeshBuilder();m.cylinder(-1.3,1.5,0,0,.022,.022,rgb(0xe2be78),.35,8);add('tension cable',m.result())}if(stage==='frozen')body('ice moon','moon',2.5,[-6,-2,-5]);debris(stage==='cargo_field'?24:14);break;
 case'antenna_field':for(let i=0;i<7;i++)beacon('antenna '+i,[(i-3)*1.25,(r()-.5)*2,(r()-.5)*3],i===3);debris(14);break;
 case'hangar':case'unfinished':{let m=new MeshBuilder(),c=rgb(0x77888f),dark=rgb(0x293e49);m.box([0,-.8,0],[7.8,.5,4.8],c);for(let x of [-3.6,3.6]){m.box([x,.2,0],[.45,2.1,4.8],dark);for(let z of [-1.85,0,1.85])m.box([x,1.5,z],[.48,.8,.3],c)}m.box([0,1.8,-2.15],[7.5,.35,.4],c);for(let x of [-2.7,-.9,.9,2.7])m.box([x,-.49,0],[.15,.06,4.35],rgb(0xe0aa62));add('exposed frame',m.result());if(stage==='hangar')capsule('trapped shuttle',[.2,.1,0],1.6);else add('unfinished hull',buildDerelict(seed),[0,.15,0],.65);debris(8);break;}
 case'courier':case'shuttle':ship('civilian vessel','salvager',[0,0,0],.95,[.12,-.25,.15]);debris(6);break;
 case'capsule':case'lifeboat':capsule('escape vessel',[0,0,0],stage==='lifeboat'?2.45:2.05);beacon('rescue beacon',[2.8,1,-.8]);ship('wayfarer','wayfarer',[-3,-1.3,1.6],.48,[0,.45,0]);break;
 case'mining':add('ore asteroid',buildAsteroid(seed,2.7),[0,-1.7,0]);add('installation',buildMiningRig(seed),[0,.65,0]);for(let i=0;i<8;i++)add('rock '+i,buildAsteroid(`${seed}:rock:${i}`,.25+r()*.4),[(i-4)*1.5,-2-r(),-3-r()*2]);break;
 case'platform':case'drydock':station(stage,[0,0,0],1.15);ship('service ship','salvager',[4,-1.1,1.5],.5,[0,-.6,0]);break;
 case'convoy':for(let i=0;i<3;i++)ship('freighter '+i,'salvager',[(i-1)*3.7,.5-i*.65,-i*.8],.53,[0,-.35,0]);ship('escort','interceptor',[1.3,-2,2],.48,[0,.4,0]);break;
 case'checkpoint':station('checkpoint',[-2.6,.1,-1],.7);ship('patrol','sentinel',[2.7,-.3,1.4],.72,[0,2.9,0]);break;
 case'beacon':beacon('relay beacon',[0,0,0]);ship('wayfarer','wayfarer',[-2.6,-.8,1.1],.65);break;
 case'nebula':nebula=buildNebula(seed);ship('wayfarer','wayfarer',[0,-.2,.7],.8,[0,-.4,0]);for(let i=0;i<8;i++)add('dust fragment '+i,buildAsteroid(`${seed}:${i}`,.15+r()*.3),[(r()-.5)*12,(r()-.5)*3,-2-r()*5]);break;
 case'moon':body('moon','moon',3.3,[0,0,0]);beacon('orbital beacon',[4.4,-.4,0]);break;
 case'ring':body('distant planet','gas',2.6,[-3.8,-1.9,-4]);add('outer ring',buildRings(2.7,seed,4),[-3.8,-1.9,-4],1,[.3,0,.18]);station('orbital ring structure',[1.8,.2,.9],.8,true);break;
 case'hostile':case'drone':case'sentinel':ship('wayfarer','wayfarer',[-3.8,-.5,.8],.65,[0,-.25,0]);ship('contact',stage==='hostile'?'raider':stage,[2.8,.45,-.3],.85,[0,Math.PI-.2,0]);break;
 default:throw Error('Unsupported stage '+stage);
 }
 return {objects,stars:starfield(seed,1650),...(nebula?{nebula}:{}),camera:{eye:[4.7,3.4,['wreck','frozen','capsule','lifeboat','wayfarer','shuttle','courier'].includes(stage)?14.6:17.5],target:[0,0,0],height:10.5}};
}
/** Current scene text and cast are supplied by the caller; no undiscovered scenes are exposed. */
export function createNarrativeScene({seed=2187,stage,encounterId,sceneId,title,text,cast=[]}={}){
 const entry=encounterId&&encounterStages[`${encounterId}:${sceneId}`];if(encounterId&&!entry)throw Error('Unknown encounter scene');if(entry&&stage&&stage!==entry.stage)throw Error('Encounter stage mismatch');stage=entry?.stage??stage;if(!NARRATIVE_STAGES.includes(stage))throw Error('Unknown narrative stage');if(typeof text!=='string'||!text.trim()||typeof title!=='string'||!title.trim())throw Error('Current narrative text and title required');
 if(!Array.isArray(cast)||new Set(cast.map(c=>c.id)).size!==cast.length)throw Error('Invalid cast');const visible=cast.filter(c=>c.status==='ok'&&Object.hasOwn(looks,c.id));const key=`${seed}:${encounterId??stage}`;const d=roomKinds.includes(stage)?createRoom(stage,key,visible):createExterior(stage,key);
 return {...d,seed,mode:'narrative',description:format(stage)+' · procedural narrative set',profile:{family:format(stage)},composition:stage,narrative:{stage,title,text,encounterId:encounterId??null,sceneId:sceneId??null,cast:d.objects.filter(o=>o.name.startsWith('cast:')).map(o=>o.name.slice(5))}};
}
/** Explicit shot selection only. Caller enforces record eligibility/repeat policy; no automatic advancement. */
export function createCinematicBeat({seed=2187,record,beatIndex,crew=[]}={}){if(!record||!Array.isArray(record.beats)||!Number.isInteger(beatIndex)||beatIndex<0||beatIndex>=record.beats.length)throw Error('Invalid cinematic beat');const b=record.beats[beatIndex];if(!NARRATIVE_STAGES.includes(b.stage))throw Error('Explicit stage required');const named=Object.hasOwn(looks,b.speakerId);const cast=named?crew.filter(c=>c.id===b.speakerId&&c.status==='ok'):[];if(named&&!cast.length)throw Error('Named speaker unavailable');const d=createNarrativeScene({seed,stage:b.stage,title:record.title??record.id,text:b.text,cast});d.narrative.cinematic={recordId:record.id,beatIndex,total:record.beats.length,speakerId:b.speakerId,visualDirection:b.visualDirection};return d;}
