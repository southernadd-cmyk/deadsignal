import {expect,test} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {wrap} from '../../src/storage/save';
import {seedSettings,twoSwitch} from './helpers';

test('CA14 mission art is local, noninteractive and stable across transmission and reader',async({page},info)=>{
 await page.setViewportSize({width:1440,height:900});
 await seedSettings(page,{graphicsEnabled:true,textSize:18});
 await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),wrap(newGame({seed:42,difficulty:'story',mode:'aapa'})));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./?aapaPreview=1');
 await twoSwitch(page,'title-continue');
 const layout=page.locator('#layout');
 await expect(layout).toHaveClass(/encounter-theatre/);
 await expect(layout).toHaveAttribute('data-mission-art','true');
 const art=page.locator('.theatre-art');
 await expect(art).toHaveAttribute('data-cinematic','ready');
 await expect.poll(()=>art.evaluate((e:HTMLImageElement)=>e.complete&&e.naturalWidth===1280)).toBe(true);
 const url=await art.getAttribute('src');
 expect(url).toMatch(/^blob:/);
 const saved=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
 if(await page.locator('[data-id="mission-next"]').count()){
  await twoSwitch(page,'mission-next');
  await expect(art).toHaveAttribute('src',url!);
 }
 const geometry=await page.evaluate(()=>{
  const visual=document.querySelector('.theatre-visual')!.getBoundingClientRect();
  const script=document.querySelector('.theatre-script')!.getBoundingClientRect();
  const layout=document.querySelector('#layout')!.getBoundingClientRect();
  return {fraction:visual.width/layout.width,visualRight:visual.right,scriptLeft:script.left,centreDelta:Math.abs((visual.top+visual.bottom-script.top-script.bottom)/2)};
 });
 expect(geometry.fraction).toBeGreaterThan(.60);
 expect(geometry.visualRight).toBeLessThanOrEqual(geometry.scriptLeft);
 expect(geometry.centreDelta).toBeLessThan(5);
 await expect(page.locator('#hint')).not.toContainText('Welcome to the bridge');
 await info.attach('mission-art',{body:await page.screenshot(),contentType:'image/png'});
 expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
 await twoSwitch(page,'__reader-open');
 await expect(page.locator('.reader-sheet')).toBeVisible();
 await twoSwitch(page,'__reader-close');
 await expect(art).toHaveAttribute('data-cinematic','ready');
 await expect.poll(()=>art.evaluate((e:HTMLImageElement)=>e.complete&&e.naturalWidth===1280)).toBe(true);
 expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saved);
 expect(errors).toEqual([]);
});

test('CA20 tablet mission artwork survives resize and returns from safe compact fallback',async({page},info)=>{
 await page.setViewportSize({width:1024,height:768});
 await seedSettings(page,{graphicsEnabled:true,textSize:18});
 await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),wrap(newGame({seed:42,difficulty:'story',mode:'aapa'})));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./?aapaPreview=1');
 await twoSwitch(page,'title-continue');
 const layout=page.locator('#layout'),art=page.locator('.theatre-art');
 await expect(layout).toHaveAttribute('data-mission-art','true');
 await expect(art).toHaveAttribute('data-cinematic','ready');
 const saved=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
 const geometry=await page.evaluate(()=>{
  const visual=document.querySelector('.theatre-visual')!.getBoundingClientRect();
  const script=document.querySelector('.theatre-script')!.getBoundingClientRect();
  const footer=document.querySelector('.theatre-footer')!.getBoundingClientRect();
  return {visualWidth:visual.width,visualHeight:visual.height,nonoverlap:visual.right<=script.left,footerFits:footer.bottom<=innerHeight+1,rootFits:document.documentElement.scrollHeight<=innerHeight+2};
 });
 expect(geometry.visualWidth).toBeGreaterThan(400);
 expect(geometry.visualHeight).toBeGreaterThan(150);
 expect(geometry.nonoverlap&&geometry.footerFits&&geometry.rootFits).toBe(true);
 await info.attach('mission-art-tablet',{body:await page.screenshot(),contentType:'image/png'});
 await page.setViewportSize({width:800,height:600});
 await expect(layout).not.toHaveClass(/encounter-theatre/);
 await expect(page.locator('#menu')).toBeVisible();
 await page.setViewportSize({width:1024,height:768});
 await expect(layout).toHaveClass(/encounter-theatre/);
 await expect(art).toHaveAttribute('data-cinematic','ready');
 await expect.poll(()=>art.evaluate((e:HTMLImageElement)=>e.complete&&e.naturalWidth===1280)).toBe(true);
 await twoSwitch(page,'__reader-open');
 await expect(page.locator('.reader-sheet')).toBeVisible();
 await twoSwitch(page,'__reader-close');
 await expect(art).toHaveAttribute('data-cinematic','ready');
 expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saved);
 expect(errors).toEqual([]);
});

test('CA21 graphics disabled leaves mission narrative and repeat available',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await seedSettings(page,{graphicsEnabled:false,textSize:26,highContrast:true,reducedMotion:true});
 await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),wrap(newGame({seed:42,difficulty:'story',mode:'aapa'})));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./?aapaPreview=1');
 await twoSwitch(page,'title-continue');
 await expect(page.locator('#layout')).toHaveAttribute('data-mission-art','true');
 await expect(page.locator('.theatre-art')).toBeHidden();
 await expect(page.locator('.theatre-visual')).toBeHidden();
 await expect(page.locator('#screen-body')).toBeVisible();
 const saved=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
 const passage=await page.locator('#screen-body').textContent();
 await twoSwitch(page,'mission-repeat');
 expect(await page.locator('#screen-body').textContent()).toBe(passage);
 await twoSwitch(page,'__reader-open');
 await expect(page.locator('.reader-sheet')).toBeVisible();
 await twoSwitch(page,'__reader-close');
 await expect(page.locator('#screen-body')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saved);
 expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
 expect(errors).toEqual([]);
});

test('CA21 high contrast still is decorative and repeat never changes save or art',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await seedSettings(page,{graphicsEnabled:true,textSize:22,highContrast:true,reducedMotion:true});
 await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),wrap(newGame({seed:42,difficulty:'story',mode:'aapa'})));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./?aapaPreview=1');
 await twoSwitch(page,'title-continue');
 const art=page.locator('.theatre-art');
 await expect(art).toHaveAttribute('data-cinematic','ready');
 await expect(page.locator('.theatre-visual')).toHaveAttribute('aria-hidden','true');
 expect(await page.locator('.theatre-visual [data-scan]').count()).toBe(0);
 const src=await art.getAttribute('src');
 const saved=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
 await twoSwitch(page,'mission-repeat');
 await expect(art).toHaveAttribute('src',src!);
 expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saved);
 expect(errors).toEqual([]);
});
