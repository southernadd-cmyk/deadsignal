// Run from repository root after npm ci and npx playwright install chromium.
// Uses a local static HTTP server; no live game deployment or scanner.
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from '@playwright/test';
const root=process.cwd(),out=resolve(process.argv[2]??'ui3d-review-output');
const server=createServer(async(req,res)=>{
 try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+sep))throw Error('Invalid path');
 const data=await readFile(path);res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.json':'application/json'})[extname(path)]??'application/octet-stream');res.end(data);
 }catch{res.statusCode=404;res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;const manifest=[];
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});await mkdir(out,{recursive:true});await mkdir(resolve(out,'fallbacks'),{recursive:true});
 const scenes=['title','bridge','navigation','jump','encounter','dock','combat','resolution','crew','debrief'];
 const modes=[['wide',1920,1080,18,0],['medium',1280,800,18,0],['narrow',390,844,18,0],['large-text',1280,800,32,0],['high-contrast',1280,800,18,1]];
 const tasks=scenes.flatMap(scene=>modes.map(mode=>({scene,mode,state:'focus'})));
 tasks.push(...['brake','park'].map(state=>({scene:'combat',mode:modes[0],state})));
 for(const {scene,mode,state} of tasks){
  const [name,width,height,font,hc]=mode,bp=name==='large-text'?'narrow':name==='high-contrast'?'medium':name;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>{errors.push(e.stack??e.message);console.error('Browser exception:',e.stack??e.message);});page.on('console',m=>{if(m.type()==='error')console.error('Browser console:',m.text());});
  const url='http://127.0.0.1:'+server.address().port+'/docs/presentation3d/mockups/review.html?'+new URLSearchParams({scene,bp,font:String(font),hc:String(hc),state});
  try{console.log('Starting '+scene+' '+name+' '+state);await page.goto(url);try{await page.waitForFunction(()=>window.review,undefined,{timeout:30000});}catch(e){const diagnostic={scene,name,state,errors,message:String(e),body:await page.locator('body').innerText().catch(()=>''),stage:await page.locator('#stage').boundingBox().catch(()=>null)};await writeFile(resolve(out,'failure.json'),JSON.stringify(diagnostic,null,2));await page.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});throw Error(JSON.stringify(diagnostic));}
   const result=await page.evaluate(()=>({backend:window.review.backend,focus:window.review.focused,overflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight,cardCount:document.querySelectorAll('.card').length,layout:(()=>{const rect=e=>e.getBoundingClientRect(),root=document.querySelector('#root'),deck=document.querySelector('#deck'),list=document.querySelector('#cards'),detail=document.querySelector('#detail'),stage=document.querySelector('#stage'),chip=document.querySelector('#chip'),cards=[...document.querySelectorAll('.card')],narrow=root.classList.contains('narrow'),a=rect(list),b=rect(detail),d=rect(deck),s=rect(stage);return {cardContentClipped:cards.some(c=>c.scrollHeight>c.clientHeight+2||c.scrollWidth>c.clientWidth+2),cardOverlap:cards.some((c,i)=>cards.slice(i+1).some(o=>{const p=rect(c),q=rect(o);return Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1})),deckOverlap:a.bottom>b.top+1||b.bottom>d.bottom+1,stageHeight:s.height,stageRequired:root.classList.contains('large-text')?220:40,minCardHeight:Math.min(...cards.map(c=>rect(c).height)),minRequiredHeight:narrow?64:96,chipClipped:!chip.hidden&&(rect(chip).left<s.left-1||rect(chip).right>s.right+1||rect(chip).top<s.top-1||rect(chip).bottom>s.bottom+1),listHorizontalOverflow:list.scrollWidth>list.clientWidth+2,wideListOverflow:!narrow&&list.scrollHeight>list.clientHeight+2}})()}));
   if(errors.length||result.backend==='Graphics offline'||result.overflow||result.cardCount>6||result.layout.cardContentClipped||result.layout.cardOverlap||result.layout.deckOverlap||result.layout.stageHeight<result.layout.stageRequired||result.layout.minCardHeight<result.layout.minRequiredHeight||result.layout.chipClipped||result.layout.listHorizontalOverflow||result.layout.wideListOverflow)throw Error(JSON.stringify({errors,result}));
   const file=scene+'-'+name+(state==='focus'?'':'-'+state)+'.png';
   await page.screenshot({path:resolve(out,file),animations:'disabled'});
   if(name==='wide'&&state==='focus'){
    const png=await page.evaluate(()=>window.review.exportPNG());
    const data=Buffer.from(png.split(',')[1],'base64');
    if(data.readUInt32BE(16)<1600)throw Error('Fallback width below 1600');
    await writeFile(resolve(out,'fallbacks',scene+'.png'),data);
   }
   manifest.push({file,scene,state,width,height,font,hc,...result});
   await writeFile(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));
   console.log('Captured '+file+' ('+result.backend+')');
  }finally{await page.close();}
 }
 await writeFile(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));
 console.log('Generated '+manifest.length+' screenshots and '+scenes.length+' fallback PNGs.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
