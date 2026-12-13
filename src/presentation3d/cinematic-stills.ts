/** Local still-image service; caller owns display and cancellation on screen changes.
 * No game mutations, animation loop, external requests or object URL allocations.
 */
import {ITEMS} from '../content/equipment';
import {paintEnvironment} from './environment-art';
import {portraitLayers} from '../engine/cinematicComposition';
import {paintCharacterMontage,shotPortraitCount} from './character-montage';
import type {CinematicDescriptor} from '../engine/cinematic';
export interface StillOptions {width?:number;height?:number;highContrast?:boolean}
export interface CinematicStill {blob:Blob;alt:string;width:number;height:number;missingPortraits:string[]}
export function stillDimensions(options:StillOptions={}){
 const w=options.width??1280,h=options.height??720;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error('Invalid still dimensions');
 const scale=Math.min(1,1600/w,900/h);
 return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
export function stillKey(d:CinematicDescriptor,options:StillOptions={}){
 const {width,height}=stillDimensions(options);
 return JSON.stringify(['CA22-v1',d.key,width,height,!!options.highContrast]);
}
export function portraitAsset(base:string,path:string):string|null{
 // Only packaged portrait PNGs, never arbitrary save-provided URLs.
 if(!/^portraits\/[a-zA-Z0-9_-]+\.png$/.test(path))return null;
 return base.replace(/\/$/,'')+'/assets/'+path;
}
export function stillAlt(d:CinematicDescriptor):string{
 const roster=d.cast.map(c=>c.name+(c.status==='down'?' (incapacitated)':c.injured?' (injured)':'')).join(', ');
 return d.art.motif+'. Expedition roster: '+(roster||'no surviving crew')+'. Hull '+d.ship.hull+' of '+d.ship.hullMax+'. Shield '+d.ship.shield+'. Fires: '+(d.ship.fires.join(', ')||'none')+'. Breaches: '+(d.ship.breaches.join(', ')||'none')+'. Weapon: '+(ITEMS[d.ship.weapon]?.name??d.ship.weapon)+'. Utility: '+(d.ship.utility?(ITEMS[d.ship.utility]?.name??d.ship.utility):'none')+'. Upgrades: '+(d.ship.upgrades.map(id=>ITEMS[id]?.name??id).join(', ')||'none')+'.';
}
type RenderStill=(d:CinematicDescriptor,options:StillOptions)=>Promise<CinematicStill>;
/** Bounded LRU, with in-flight deduplication. Failed renders never enter the cache.
 * Generation token prevents late results repopulating a cleared cache. */
export function createStillCache(render:RenderStill,maxEntries=8,maxBytes=16*1024*1024){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<1||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('Invalid still cache bounds');
 const cache=new Map<string,CinematicStill>(),pending=new Map<string,Promise<CinematicStill>>();
 let bytes=0,generation=0;
 function get(d:CinematicDescriptor,options:StillOptions={}):Promise<CinematicStill>{
  const key=stillKey(d,options),hit=cache.get(key);
  if(hit){cache.delete(key);cache.set(key,hit);return Promise.resolve(hit);}
  const active=pending.get(key);if(active)return active;
  const epoch=generation;
  // Capture before yielding so subsequent changes to the caller's descriptor cannot change the still.
  const snapshot=structuredClone(d),opts={...options};
  const task=Promise.resolve().then(()=>render(snapshot,opts)).then(result=>{
   if(epoch===generation&&!result.missingPortraits.length&&result.blob.size<=maxBytes){
    cache.set(key,result);bytes+=result.blob.size;
    while(cache.size>maxEntries||bytes>maxBytes){const first=cache.keys().next().value!;bytes-=cache.get(first)!.blob.size;cache.delete(first);}
   }
   return result;
  }).finally(()=>{if(pending.get(key)===task)pending.delete(key);});
  pending.set(key,task);return task;
 }
 return {get,clear(){generation++;cache.clear();pending.clear();bytes=0;},get size(){return cache.size;},get bytes(){return bytes;}};
}
async function loadPortrait(doc:Document,url:string):Promise<HTMLImageElement|null>{
 const img=doc.createElement('img');
 return new Promise(resolve=>{
  // Local packaged assets may be missing: bounded wait, no substituted identity.
  const timer=setTimeout(()=>finish(null),2500);
  function finish(value:HTMLImageElement|null){clearTimeout(timer);img.onload=null;img.onerror=null;resolve(value);}
  img.onload=()=>finish(img.naturalWidth&&img.naturalHeight?img:null);
  img.onerror=()=>finish(null);img.src=url;
 });
}
export async function renderCinematicStill(doc:Document,base:string,d:CinematicDescriptor,options:StillOptions={}):Promise<CinematicStill>{
 const {width,height}=stillDimensions(options),portraits=portraitLayers(d).slice(0,shotPortraitCount(d.art.shot,d.cast.length));
 const canvas=doc.createElement('canvas');
 Object.defineProperties(canvas,{clientWidth:{value:width},clientHeight:{value:height}});
 canvas.width=width;canvas.height=height;
 try{
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Still canvas unavailable');
  paintEnvironment(ctx,d,width,height);
  const images=await Promise.all(portraits.map(p=>{
   const url=portraitAsset(base,p.portrait);return url?loadPortrait(doc,url):Promise.resolve(null);
  }));
  const missingPortraits=paintCharacterMontage(ctx,doc,portraits,images,width,height,d.art.palette,!!options.highContrast,d.art.shot);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Still PNG export failed')),'image/png'));
  return {blob,alt:stillAlt(d),width,height,missingPortraits};
 }finally{canvas.width=1;canvas.height=1;}
}
export function createCinematicStillService(doc:Document,base:string){
 return createStillCache((d,options)=>renderCinematicStill(doc,base,d,options));
}
