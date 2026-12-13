import {newGame} from '../../src/engine/game';
import {WEAPONS,MODULES,UPGRADES} from '../../src/content/equipment';
import {makeCrew} from '../../src/content/crew';
import {AAPA_EPISODES} from '../../src/engine/episodeGraph';
import {cinematicDescriptor} from '../../src/engine/cinematic';
import {shotPortraitCount} from '../../src/presentation3d/character-montage';
import {createCinematicStillService} from '../../src/presentation3d/cinematic-stills';

const service=createCinematicStillService(document,'./');
const cases=[
 ...AAPA_EPISODES.episodes.map(e=>({id:e.id,scene:e.entry,variant:'normal'})),
 ...['restore_independent','restore_limited','isolate_cooperative','isolate_solitary','disable'].map(v=>({id:'ending-'+v,scene:'return.'+v,variant:v})),
 {id:'changed-roster',scene:'labyrinth.entry',variant:'changed'},
 {id:'no-survivors',scene:'return.report',variant:'empty'},
 {id:'controller-restored',scene:'finale.approach',variant:'restore_independent'},
 {id:'controller-disabled',scene:'finale.approach',variant:'disable'},
 {id:'ship-normal',scene:'shores.victory',variant:'normal'},
 {id:'ship-damaged',scene:'shores.victory',variant:'damage'},
 {id:'ship-equipped',scene:'shores.victory',variant:'equipped'},
 {id:'ship-bridge-breach',scene:'shores.victory',variant:'bridge-breach'},
 {id:'ship-remote-fire',scene:'shores.victory',variant:'remote-fire'},
 {id:'ship-torpedo',scene:'shores.victory',variant:'torpedo'},
];
async function render(id:string){
 const c=cases.find(x=>x.id===id);if(!c)throw Error('Unknown fixture');
 const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 s.director!.cursor.node=c.scene;
 if(c.variant==='changed'){
  s.crew[0].status='dead';s.crew[1].status='down';s.crew[1].hp=0;
  s.crew[2].hp=3;s.crew.push(makeCrew('sana'));s.ship.hull=1;s.ship.fires=['bridge'];
 }else if(c.variant==='damage'){
  s.ship.hull=1;s.ship.shield=0;s.ship.fires=['bridge'];s.ship.breaches=['cargo'];s.ship.systems.bridge.integrity=1;
 }else if(c.variant==='bridge-breach'){
  s.ship.breaches=['bridge'];s.ship.systems.bridge.integrity=1;
 }else if(c.variant==='remote-fire'){
  s.ship.fires=['cargo'];s.ship.systems.cargo.integrity=1;
 }else if(c.variant==='torpedo'){
  s.equipment.weapon='heavy_torpedo';s.equipment.utility='wideband_scanner';
 }else if(c.variant==='equipped'){
  s.equipment.weapon=Object.keys(WEAPONS).find(id=>id!==s.equipment.weapon)!;
  s.equipment.utility=Object.keys(MODULES)[0];s.equipment.upgrades=[Object.keys(UPGRADES)[0]];
 }else if(c.variant==='empty')s.crew.forEach(x=>x.status='dead');
 else if(c.variant.startsWith('restore'))s.director!.resolution={mode:'restore',links:1,oversight:c.variant==='restore_independent',aid:false};
 else if(c.variant.startsWith('isolate'))s.director!.resolution={mode:'isolate',links:0,oversight:false,aid:c.variant==='isolate_cooperative'};
 else if(c.variant==='disable')s.director!.resolution={mode:'disable',links:0,oversight:false,aid:false};
 const before=JSON.stringify(s),d=cinematicDescriptor(s)!;
 const start=performance.now(),still=await service.get(d);
 const duration=performance.now()-start;
 const hit=await service.get(d);
 const bytes=new Uint8Array(await still.blob.arrayBuffer());
 const bitmap=await createImageBitmap(still.blob);
 const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
 const ctx=canvas.getContext('2d')!;ctx.drawImage(bitmap,0,0);
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 const colours=new Set<number>();
 for(let i=0;i<pixels.length;i+=64)colours.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
 bitmap.close();
 return {id,shot:d.art.shot,portraitCount:shotPortraitCount(d.art.shot,d.cast.length),bytes:Array.from(bytes),alt:still.alt,width:canvas.width,height:canvas.height,
  missing:still.missingPortraits,duration,colours:colours.size,cacheHit:hit===still,
  unchanged:JSON.stringify(s)===before,cacheSize:service.size,cacheBytes:service.bytes};
}
Object.assign(window,{cinematicFixture:{ids:cases.map(c=>c.id),render}});
