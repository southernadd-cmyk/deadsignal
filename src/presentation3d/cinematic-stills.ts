/** Local still-image service; caller owns display and cancellation on screen changes.
 * No game mutations, animation loop, external requests or object URL allocations.
 */
import {createSoftwareRenderer} from './index.mjs';
import {composeCinematic} from '../engine/cinematicComposition';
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
 return JSON.stringify(['CA07-v1',d.key,width,height,!!options.highContrast]);
}
export function portraitAsset(base:string,path:string):string|null{
 // Only packaged portrait PNGs, never arbitrary save-provided URLs.
 if(!/^portraits\/[a-zA-Z0-9_-]+\.png$/.test(path))return null;
 return base.replace(/\/$/,'')+'/assets/'+path;
}
export function stillAlt(d:CinematicDescriptor):string{
 const roster=d.cast.map(c=>c.name+(c.status==='down'?' (incapacitated)':c.injured?' (injured)':'')).join(', ');
 return d.art.motif+'. Expedition roster: '+(roster||'no surviving crew')+'. Hull '+d.ship.hull+' of '+d.ship.hullMax+'.';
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
 const {width,height}=stillDimensions(options),composition=composeCinematic(d);
 const canvas=doc.createElement('canvas');
 Object.defineProperties(canvas,{clientWidth:{value:width},clientHeight:{value:height}});
 canvas.width=width;canvas.height=height;
 const renderer=createSoftwareRenderer(canvas);
 try{
  renderer.setScene(composition.scene);renderer.draw();
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Still canvas unavailable');
  const images=await Promise.all(composition.portraits.map(p=>{
   const url=portraitAsset(base,p.portrait);return url?loadPortrait(doc,url):Promise.resolve(null);
  }));
  const missingPortraits:string[]=[];
  const shade=ctx.createLinearGradient(0,height*.42,0,height);
  shade.addColorStop(0,'rgba(5,10,17,0)');shade.addColorStop(1,'rgba(5,10,17,.94)');
  ctx.fillStyle=shade;ctx.fillRect(0,height*.42,width,height*.58);
  composition.portraits.forEach((p,i)=>{
   const x=p.x*width,y=p.y*height,w=p.width*width,h=p.height*height,img=images[i];
   ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
   ctx.fillStyle='#111e29';ctx.fillRect(x,y,w,h);
   if(img){
    const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    ctx.globalAlpha=p.opacity;
    ctx.drawImage(img,x+(w-img.naturalWidth*scale)/2,y,img.naturalWidth*scale,img.naturalHeight*scale);
    ctx.globalAlpha=1;
   }else missingPortraits.push(p.id);
   const fade=ctx.createLinearGradient(0,y+h*.48,0,y+h);
   fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,.95)');
   ctx.fillStyle=fade;ctx.fillRect(x,y,w,h);
   const font=Math.max(9,Math.round(height*.025));
   ctx.fillStyle='#fff';ctx.font='600 '+font+'px sans-serif';
   ctx.fillText(p.name,x+5,y+h-font*1.4,w-10);
   if(p.injured||p.status==='down'){
    ctx.font=font*.85+'px sans-serif';ctx.fillText(p.status==='down'?'Incapacitated':'Injured',x+5,y+h-font*.35,w-10);
   }
   ctx.restore();
   ctx.strokeStyle=options.highContrast?'#fff':composition.accent;ctx.lineWidth=options.highContrast?2:1;ctx.strokeRect(x,y,w,h);
  });
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Still PNG export failed')),'image/png'));
  return {blob,alt:stillAlt(d),width,height,missingPortraits};
 }finally{renderer.dispose();canvas.width=1;canvas.height=1;}
}
export function createCinematicStillService(doc:Document,base:string){
 return createStillCache((d,options)=>renderCinematicStill(doc,base,d,options));
}
