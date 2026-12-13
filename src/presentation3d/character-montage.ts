import type {PortraitLayer} from '../engine/cinematicComposition';
import type {ArtDirection,ShotKind} from '../engine/cinematic';
export function montageLayout(count:number,width:number,height:number){
 // Keep the upper half of the environment clear; larger central lead, smaller flanks.
 const n=Math.max(0,Math.min(3,count));
 return Array.from({length:n},(_,i)=>{
  const lead=i===0, size=height*(lead?.65:.54);
  const center=n===1?.5:n===2?(lead?.58:.32):[.5,.24,.76][i];
  return {x:width*center-size*.43,y:height-size,width:size*.86,height:size,lead};
 });
}
/** Editorial roster overlays: never imply that an actor attended the encounter. */
export function shotPortraitCount(shot:ShotKind,count:number){
 return Math.max(0,Math.min(count,shot==='portrait'?1:shot==='tableau'?3:0));
}
export function shotLayout(shot:ShotKind,count:number,width:number,height:number){
 const n=shotPortraitCount(shot,count);
 if(shot==='portrait'&&n){const h=height*.94,w=Math.min(width*.49,h*.86);return [{x:width*.23-w/2,y:height-h,width:w,height:h,lead:true}];}
 if(shot==='tableau')return Array.from({length:n},(_,i)=>{
  const h=height*(i===0?.47:.39),w=Math.min(width*.22,h*.86);
  const center=n===1?.18:[.18,.82,.06][i];
  return {x:Math.max(0,width*center-w/2),y:height-h,width:w,height:h,lead:i===0};
 });
 return [];
}
const tints:Record<ArtDirection['palette'],string>={cold:'#5986af',amber:'#b48c55',neutral:'#8ba8ad',emergency:'#b76b60'};
export function paintCharacterMontage(ctx:CanvasRenderingContext2D,doc:Document,portraits:PortraitLayer[],images:(HTMLImageElement|null)[],width:number,height:number,palette:ArtDirection['palette'],highContrast:boolean,shot?:ShotKind):string[]{
 const missing=portraits.filter((_,i)=>!images[i]).map(p=>p.id);
 if(!portraits.length)return missing;
 const positions=shot?shotLayout(shot,portraits.length,width,height):montageLayout(portraits.length,width,height);
 const shade=ctx.createLinearGradient(0,height*.7,0,height);
 shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(4,8,14,.90)');
 ctx.fillStyle=shade;ctx.fillRect(0,height*.7,width,height*.3);
 // This is explicitly a poster montage, never a claim of physical scene attendance.
 const order=positions.map((_,i)=>i).reverse();
 for(const i of order){
  const p=portraits[i],img=images[i],r=positions[i];if(!img)continue;
  const layer=doc.createElement('canvas');layer.width=Math.max(1,Math.ceil(r.width));layer.height=Math.max(1,Math.ceil(r.height));
  const g=layer.getContext('2d');if(!g)throw Error('Portrait layer unavailable');
  const w=layer.width,h=layer.height;
  const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
  // Preserve original identity and facial proportions, no generated replacement face.
  g.drawImage(img,(w-img.naturalWidth*scale)/2,0,img.naturalWidth*scale,img.naturalHeight*scale);
  // Match local palette and directional light while retaining the packaged face.
  g.globalCompositeOperation='source-atop';g.globalAlpha=highContrast?0:.22;g.fillStyle=tints[palette];g.fillRect(0,0,w,h);
  if(!highContrast){
   const lighting=g.createLinearGradient(0,0,w,h*.7);
   lighting.addColorStop(0,'rgba(190,215,225,.18)');lighting.addColorStop(.48,'transparent');lighting.addColorStop(1,'rgba(4,9,17,.48)');
   g.globalAlpha=1;g.fillStyle=lighting;g.fillRect(0,0,w,h);
  }
  g.globalAlpha=1;g.globalCompositeOperation='destination-in';
  const feather=g.createRadialGradient(w*.5,h*.37,w*.13,w*.5,h*.40,w*.62);
  feather.addColorStop(0,'#fff');feather.addColorStop(.42,'#fff');feather.addColorStop(.78,'rgba(255,255,255,.48)');feather.addColorStop(1,'transparent');
  g.fillStyle=feather;g.fillRect(0,0,w,h);
  const bottom=g.createLinearGradient(0,0,0,h);bottom.addColorStop(0,'#fff');bottom.addColorStop(.56,'#fff');bottom.addColorStop(.83,'rgba(255,255,255,.36)');bottom.addColorStop(1,'transparent');
  g.fillStyle=bottom;g.fillRect(0,0,w,h);
  ctx.save();ctx.globalAlpha=p.status==='down'?.72:p.opacity;ctx.drawImage(layer,r.x,r.y,r.width,r.height);ctx.restore();
  layer.width=1;layer.height=1;
 }
 // One shared caption, not a grid of cards. Missing portraits retain their real name.
 const caption=portraits.map(p=>p.caption).join('   /   ');
 ctx.save();ctx.fillStyle=highContrast?'#000':'rgba(4,8,14,.86)';ctx.fillRect(0,height*.94,width,height*.06);
 ctx.font='600 '+Math.max(9,Math.round(height*.024))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
 ctx.fillText(caption,width/2,height*.97,width*.94);ctx.restore();
 return missing;
}
