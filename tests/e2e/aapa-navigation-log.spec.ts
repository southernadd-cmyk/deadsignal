import {expect,test} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {aapaCourseStatus,aapaTravelLog} from '../../src/content/aapaNavigation';
import {wrap,unwrap} from '../../src/storage/save';
import {choose,suspendedAt} from '../fixtures/aapaResume';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY04b travel history via '+(mode==='one'?'navigation':'captain’s log')+' ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  // Two-switch fixture has two real arrivals; one-switch fixture authorises from the UI.
  const start=mode==='one'?choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3'):suspendedAt('golden.depart');
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-navigation-log-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-navigation-log-seeded','1');
   }
   const w=window as unknown as Window & {navigationUtterances:string[]};
   w.navigationUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.navigationUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {navigationUtterances:string[]}).navigationUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  await page.goto('./?aapaPreview=1');await select('title-continue');
  let captainPage:string|null=null;
  if(mode==='one'){
   for(let i=0;i<8&&await page.locator('[data-id="mission-next"]').count();i++)await select('mission-next');
   await select('mission-depart');await expect(app).toHaveAttribute('data-screen','game-nav');
   await expect(page.locator('.navigation-story')).toContainText('Course authorised: First gateway approach');
   const pending=unwrap((await raw())!).state!;
   expect(pending.inventory).toEqual(start.inventory);
   expect(pending.stats.jumps).toBe(start.stats.jumps);
   await select('nav-history');
  }else{
   await select('mission-ship');await select('mission-captain-log');
   await select('captain-next');captainPage=await passage.textContent();
   await select('captain-route');
  }
  const original=await raw(),state=unwrap(original!).state!,lines=aapaTravelLog(state);
  expect(lines[1]).toBe(aapaCourseStatus(state));
  await expect(app).toHaveAttribute('data-screen','game-navigation-log');
  for(const [i,line] of lines.entries()){
   await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const r=document.documentElement,body=document.querySelector('#screen-body')!,b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
    return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<lines.length-1)await select('travel-log-next');
  }
  const last=lines.at(-1)!,prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('travel-log-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('travel-log-previous');await expect(passage).toHaveText(lines.at(-2)!);
  await select('travel-log-back');
  if(mode==='one'){
   await expect(app).toHaveAttribute('data-screen','game-nav');
   await select('nav-aapa:courier');await select('confirm-cancel');
   await expect(app).toHaveAttribute('data-screen','game-nav');
   expect(await raw()).toBe(original);
  }else{
   await expect(app).toHaveAttribute('data-screen','game-captain-log');
   await expect(passage).toHaveText(captainPage!);
   expect(await raw()).toBe(original);
  }
  await page.reload();await select('title-continue');
  expect(unwrap((await raw())!).state).toEqual(state);
  if(mode==='one'){await select('br-nav');await select('nav-history');}
  else {await select('mission-ship');await select('mission-captain-log');await select('captain-route');}
  await expect(passage).toHaveText(lines[0]);
 });
}
