import {test,expect} from '@playwright/test';
import {build} from 'vite';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
interface Evidence {id:string;shot:string;portraitCount:number;bytes:number[];alt:string;width:number;height:number;missing:string[];duration:number;colours:number;cacheHit:boolean;unchanged:boolean;cacheSize:number;cacheBytes:number}
interface Fixture {ids:string[];render(id:string):Promise<Evidence>}
test('CA08 actual cinematic PNGs for all episodes and state variants',async({page},info)=>{
 test.setTimeout(180_000);
 // Build test-only fixture separately: no debug menu or fixture code in shipped game.
 const bundled=await build({configFile:false,logLevel:'error',build:{write:false,minify:false,target:'es2022',lib:{entry:resolve('tests/fixtures/cinematic-browser.ts'),formats:['es'],fileName:'fixture'}}});
 const outputs=Array.isArray(bundled)?bundled:[bundled];
 const chunks=outputs.flatMap(o=>'output' in o?o.output:[]).filter(o=>o.type==='chunk');
 expect(chunks).toHaveLength(1);
 const code=chunks[0].type==='chunk'?chunks[0].code:'';
 await page.route('**/cinematic-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><title>Cinematic evidence</title></head><body><script type="module" src="./cinematic-fixture.js"></script></body></html>'}));
 await page.route('**/cinematic-fixture.js',r=>r.fulfill({contentType:'application/javascript',body:code}));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./cinematic-fixture.html');
 await page.waitForFunction(()=>!!(window as unknown as {cinematicFixture?:Fixture}).cinematicFixture);
 const ids=await page.evaluate(()=>(window as unknown as {cinematicFixture:Fixture}).cinematicFixture.ids);
 expect(ids).toHaveLength(29);
 const shots=new Set<string>();
 const endingHashes=new Set<string>();
 const shipHashes=new Set<string>();
 const summary:Omit<Evidence,'bytes'>[]=[];
 for(const id of ids){
  const {bytes,...r}=await page.evaluate(id=>(window as unknown as {cinematicFixture:Fixture}).cinematicFixture.render(id),id);
  const png=Buffer.from(bytes);
  if(id.startsWith('ship-'))shipHashes.add(createHash('sha256').update(png).digest('hex'));
  if(id==='ship-damaged'){expect(r.alt).toContain('Fires: bridge');expect(r.alt).toContain('Breaches: cargo');}
  if(id.startsWith('ending-'))endingHashes.add(createHash('sha256').update(png).digest('hex'));
  await info.attach(id,{body:png,contentType:'image/png'});
  summary.push(r);shots.add(r.shot);
  if(r.shot==='wide'||r.shot==='detail')expect(r.portraitCount,id).toBe(0);
  if(r.shot==='portrait')expect(r.portraitCount,id).toBeLessThanOrEqual(1);
  expect(png.subarray(0,8).toString('hex'),id).toBe('89504e470d0a1a0a');
  expect(r.width,id).toBe(1280);expect(r.height,id).toBe(720);
  expect(r.colours,id).toBeGreaterThan(32);
  expect(r.missing,id).toEqual([]);
  expect(r.cacheHit,id).toBe(true);expect(r.unchanged,id).toBe(true);
  expect(r.cacheSize).toBeLessThanOrEqual(8);expect(r.cacheBytes).toBeLessThanOrEqual(16*1024*1024);
  if(id==='changed-roster'){expect(r.alt).not.toContain('Mara Venn');expect(r.alt).toContain('incapacitated');expect(r.alt).toContain('injured');}
  if(id==='no-survivors')expect(r.alt).toContain('no surviving crew');
 }
 expect(shots.size).toBe(4);
 expect(endingHashes.size).toBe(5);
 expect(shipHashes.size).toBe(6);
 await writeFile(info.outputPath('cinematic-summary.json'),JSON.stringify(summary,null,2));
 await info.attach('cinematic-summary',{body:JSON.stringify(summary,null,2),contentType:'application/json'});
 expect(errors).toEqual([]);
});
