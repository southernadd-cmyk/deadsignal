import {expect,test} from '@playwright/test';
import {seedSettings,twoSwitch} from './helpers';
import {newGame,resolve} from '../../src/engine/game';
import {wrap} from '../../src/storage/save';

for (const v of [{width:1757,height:782,textSize:22},{width:1440,height:900,textSize:18}]) {
 test('AAA desktop title and bridge composition '+v.width,async({page})=>{
  await page.setViewportSize({width:v.width,height:v.height});
  await seedSettings(page,{textSize:v.textSize,graphicsEnabled:true});
  const s=newGame({seed:42,difficulty:'standard'});
  s.narrative.push('opening');
  await page.addInitScript(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(s));
  await page.goto('./');
  await expect(page.locator('#layout')).toHaveClass(/title-theatre/);
  await expect(page.locator('.title-logo')).toBeVisible();
  await expect(page.locator('#scene-zone')).toBeVisible();
  await expect(page.locator('#scene-heading')).toHaveText('WAYFARER');
  await expect(page.locator('.scene-overlay')).toBeHidden();
  await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
  await expect(page.locator('.expedition-summary h2').last()).toHaveText('Current event');
  const titleGeometry=await page.evaluate(()=>{const b=(s:string)=>document.querySelector(s)!.getBoundingClientRect();return {header:b('.title-masthead').height,scene:b('#scene-zone').height,summary:b('.expedition-summary').bottom,body:b('#screen-body').bottom,menuTop:b('#menu').top,gap:b('#scanbar').top-b('#menu').bottom,bottom:innerHeight-b('#scanbar').bottom,height:innerHeight};});
  expect(titleGeometry.header).toBeLessThan(80);
  expect(titleGeometry.scene).toBeGreaterThan(titleGeometry.height*.45);
  expect(titleGeometry.summary).toBeLessThanOrEqual(titleGeometry.body+1);
  expect(titleGeometry.summary).toBeLessThanOrEqual(titleGeometry.menuTop);
  expect(titleGeometry.gap).toBeLessThan(20);
  expect(titleGeometry.bottom).toBeLessThan(24);
  await expect(page.locator('.expedition-summary')).toContainText('Expedition in progress');
  await expect(page.locator('.expedition-summary')).toContainText('0 jumps');
  await test.info().attach('AAA-title-'+v.width,{body:await page.screenshot(),contentType:'image/png'});
  await twoSwitch(page,'title-continue');
  await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
  await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
  await expect(page.locator('#screen-body .goal')).toBeVisible();
  await expect(page.locator('.goal')).toHaveCount(1);
  await expect(page.locator('.bridge-condition')).toBeVisible();
  await expect(page.locator('.bridge-condition')).toContainText('Hull: '+s.ship.hull+'/'+s.ship.hullMax);
  await expect(page.locator('.bridge-condition')).toContainText('Fuel: '+s.inventory.fuel);
  const g=await page.evaluate(()=>{
   const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect();
   return {scene:box('.bridge-visual').height,stageWidth:box('.bridge-visual').width,viewport:innerHeight,width:innerWidth,
    sceneRight:box('#scene-zone').right,reportLeft:box('.bridge-script').left,reportWidth:box('.bridge-script').width,
    bottom:box('#scanbar').bottom,targets:[...document.querySelectorAll('#menu .act,#scanbar .act')].map(x=>x.getBoundingClientRect().height)};
  });
  expect(g.stageWidth).toBeGreaterThan(g.width*.35);
  expect(g.reportWidth).toBeGreaterThan(g.width*.5);
  expect(g.sceneRight).toBeLessThanOrEqual(g.reportLeft+1);
  expect(g.scene).toBeGreaterThan(g.viewport*.38);
  expect(g.bottom).toBeLessThanOrEqual(g.viewport);
  expect(g.targets.every(h=>h>=64)).toBe(true);
  await twoSwitch(page,'__reader-open');
  await expect(page.locator('.reader-sheet')).toBeVisible();
  await twoSwitch(page,'__reader-status');
  await expect(page.locator('.status-details')).toBeVisible();
  await twoSwitch(page,'__reader-close');
  await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
  await test.info().attach('AAA-bridge-'+v.width,{body:await page.screenshot(),contentType:'image/png'});
  await twoSwitch(page,'br-nav');
  await expect(page.locator('#layout')).toHaveClass(/navigation-theatre/);
  await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
  await expect(page.locator('.navigation-stock')).toBeVisible();
  await expect(page.locator('.navigation-visual')).toBeHidden();
  const chart=page.locator('.navigation-brief .routemap');
  await expect(chart).toBeVisible();
  expect(await chart.evaluate(el=>el.getBoundingClientRect().width/innerWidth)).toBeGreaterThan(.95);
  expect(await chart.evaluate(el=>el.getBoundingClientRect().height/innerHeight)).toBeGreaterThan(.25);
  await expect(page.locator('#screen-body .where')).toBeVisible();
  await expect(page.locator('.where')).toHaveCount(1);
  await test.info().attach('AAA-navigation-'+v.width,{body:await page.screenshot(),contentType:'image/png'});
  await twoSwitch(page,'__reader-open');
  await expect(page.locator('#layout')).not.toHaveClass(/aaa-shell/);
  await expect(page.locator('.reader-sheet')).toBeVisible();
 });
}

for (const v of [{width:1366,height:620},{width:1757,height:763}]) {
 test('AAA desktop encounter theatre and title '+v.width,async({page})=>{
 await page.setViewportSize(v);
 await seedSettings(page,{textSize:26,graphicsEnabled:true});
 let state=newGame({seed:42,difficulty:'standard'});
 state.narrative.push('opening');
 for(const action of [{type:'JUMP',to:'kestrel'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},{type:'JUMP',to:'tamsin'}] as const){
   const result=resolve(state,action);
   if(result.error)throw Error(result.error);
   state=result.state;
 }
 await page.addInitScript(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(state));
 await page.goto('./');
 await expect(page.locator('#scene-zone')).toBeVisible();
 await expect(page.locator('.expedition-summary')).toBeVisible();
 await test.info().attach('zoomed-title',{body:await page.screenshot(),contentType:'image/png'});
 await twoSwitch(page,'title-continue');
 if(v.height>=561){
   await expect(page.locator('#layout')).toHaveClass(/\bencounter-theatre\b/);
   await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
   await expect(page.locator('.theatre-visual')).toBeVisible();
   await expect(page.locator('.theatre-person')).toBeHidden();
   const g=await page.evaluate(()=>{const b=(q:string)=>document.querySelector(q)!.getBoundingClientRect();return {stage:b('.theatre-visual').width,viewport:innerWidth,body:b('#screen-body').height,scroll:document.querySelector('#screen-body')!.scrollHeight,footer:b('.theatre-footer').bottom,height:innerHeight,targets:[...document.querySelectorAll('#menu button,#scanbar button')].map(e=>e.getBoundingClientRect().height)};});
   expect(g.stage).toBeGreaterThan(g.viewport*.95);
   expect(g.scroll).toBeLessThanOrEqual(g.body+2);
   expect(g.footer).toBeLessThanOrEqual(g.height);
   expect(g.targets.every(h=>h>=64)).toBe(true);
   await test.info().attach('independent-theatre',{body:await page.screenshot(),contentType:'image/png'});
   await twoSwitch(page,'__reader-open');
   await expect(page.locator('.reader-sheet')).toBeVisible();
   await twoSwitch(page,'__reader-close');
   await expect(page.locator('#layout')).toHaveClass(/\bencounter-theatre\b/);
   return;
 }
 await expect(page.locator('#layout')).toHaveClass(/aaa-shell/);
 await expect(page.locator('#screen-body .dialogue').first()).toBeVisible();
 // Tamsin's arrival is an unidentified radio distress call, not a named crew member.
 await expect(page.locator('#screen-body .dialogue .speaker').first()).toHaveText('Distress beacon');
 await expect(page.locator('#screen-body .dialogue .portrait img')).toHaveCount(0);
 await expect(page.locator('#menu-title')).toHaveText("Captain's orders");
 await expect(page.locator('.scene-topline')).toBeHidden();
 await expect(page.locator('.scene-bottomline')).toBeHidden();
 const g=await page.evaluate(()=>{
   const b=(s:string)=>document.querySelector(s)!.getBoundingClientRect();
   const scene=b('#scene-zone'),panel=b('#panel'),body=b('#screen-body'),dialogue=b('.dialogue-text'),menu=b('#menu'),bar=b('#scanbar');
   const buttons=[...document.querySelectorAll('#scanbar button')].map(e=>e.getBoundingClientRect());
   return {utilityGap:bar.top-menu.bottom,utilityHeight:bar.height,utilityBottom:bar.bottom,bottomGap:innerHeight-bar.bottom,utilityTargets:buttons.map(b=>b.height),scene:scene.height,panel:panel.height,viewport:innerHeight,dialogueTop:dialogue.top,dialogueBottom:dialogue.bottom,bodyTop:body.top,bodyBottom:body.bottom,targets:[...document.querySelectorAll('#menu .act')].map(e=>e.getBoundingClientRect().height)};
 });
 expect(g.scene).toBeGreaterThan(g.viewport*.38);
 expect(g.utilityGap).toBeLessThan(20);
 expect(g.bottomGap).toBeLessThan(24);
 expect(g.utilityTargets.every(h=>h>=64)).toBe(true);
 await expect(page.locator('.scene-overlay')).toBeHidden();
 expect(g.panel).toBeLessThan(g.viewport*.45);
 expect(g.dialogueTop).toBeGreaterThanOrEqual(g.bodyTop-1);
 expect(g.dialogueBottom).toBeLessThanOrEqual(g.bodyBottom+1);
 expect(g.targets.every(h=>h>=64)).toBe(true);
 await test.info().attach('zoomed-encounter',{body:await page.screenshot(),contentType:'image/png'});
 await twoSwitch(page,'__reader-open');
 await expect(page.locator('.reader-sheet')).toBeVisible();
 });
}

test('AAA desktop title and bridge composition with graphics disabled retains real save information',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await seedSettings(page,{graphicsEnabled:false,textSize:22});
 await page.goto('./');
 await expect(page.locator('.expedition-summary')).toContainText('No saved expedition');
 await expect(page.locator('.expedition-summary')).toBeVisible();
 await expect(page.locator('#scene-zone')).toBeHidden();
 await test.info().attach('graphics-off-title',{body:await page.screenshot(),contentType:'image/png'});
});

test('Named encounter speaker uses the original crew portrait',async({page})=>{
 await page.setViewportSize({width:1757,height:763});
 await seedSettings(page,{textSize:26,graphicsEnabled:true});
 const state=newGame({seed:42,difficulty:'standard'});
 state.narrative.push('opening');
 const result=resolve(state,{type:'JUMP',to:'kestrel'});
 if(result.error)throw Error(result.error);
 await page.addInitScript(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(result.state));
 await page.goto('./');
 await twoSwitch(page,'title-continue');
 await expect(page.locator('#screen-body .dialogue .speaker').first()).toContainText('Ivo Chen');
 const portrait=page.locator('.theatre-person');
 await expect(portrait).toBeVisible();
 await expect.poll(()=>portrait.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 await test.info().attach('named-speaker',{body:await page.screenshot(),contentType:'image/png'});
});


// Reproduce the hub iframe: a large monitor with its Return to games bar
// taking vertical space, and the entire departure briefing still in the save.
test('Bridge fits departure briefing at hub viewport without covering ship or losing text',async({page})=>{
  await page.setViewportSize({width:1757,height:713});
  await seedSettings(page,{textSize:22,graphicsEnabled:true});
  const state=newGame({seed:42,difficulty:'standard'});
  state.narrative.push('opening','departure');
  await page.addInitScript(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(state));
  await page.goto('./');
  await twoSwitch(page,'title-continue');
  await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
  const report=page.locator('#screen-body');
  const crew=await report.locator('.dialogue .speaker').allTextContents();
  expect(crew.length).toBeGreaterThanOrEqual(3);
  for(const selector of ['.goal','.bridge-condition','.bridge-story'])
    await expect(report.locator(selector)).toBeVisible();
  const bounds=await report.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const stage=document.querySelector('#scene-zone')!.getBoundingClientRect();
    const script=document.querySelector('.bridge-script')!.getBoundingClientRect();
    return {
      stageSeparate:stage.right<=script.left+1,
      clipped:[...el.querySelectorAll<HTMLElement>('.goal,.where,.bridge-condition,.bridge-story,.dialogue,.alerts,.scan')].filter(node=>{
        if(!node.getClientRects().length) return false;
        const b=node.getBoundingClientRect();
        return b.top<r.top-1||b.bottom>r.bottom+1||b.left<r.left-1||b.right>r.right+1;
      }).map(node=>node.className),
    };
  });
  expect(bounds.stageSeparate).toBe(true);
  expect(bounds.clipped).toEqual([]);
  await test.info().attach('hub-bridge',{body:await page.screenshot(),contentType:'image/png'});
  const original=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
  await twoSwitch(page,'__reader-open');
  const pages=Number(await report.getAttribute('data-total-pages'));
  const read:string[]=[];
  for(let i=0;i<pages;i++){
    read.push(await report.innerText());
    if(i<pages-1) await twoSwitch(page,'__reader-next');
  }
  for(const name of crew) expect(read.join(' ')).toContain(name);
  await twoSwitch(page,'__reader-close');
  expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(original);
  await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
});
