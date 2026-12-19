import {expect,test} from '@playwright/test';
import {engineeringRepaired,engineeringUpgraded} from '../fixtures/aapaEngineering';
import {aapaEngineeringReport} from '../../src/content/aapaEngineering';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY04c engineering report after '+(mode==='one'?'repair':'installed upgrade')+' ('+mode+' switch)',async({page})=>{
  test.setTimeout(120000);
  const start=mode==='one'?engineeringRepaired():engineeringUpgraded();
  const lines=aapaEngineeringReport(start);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-engineering-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-engineering-seeded','1');
   }
   const w=window as unknown as Window & {engineeringUtterances:string[]};
   w.engineeringUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.engineeringUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {engineeringUtterances:string[]}).engineeringUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const original=await raw();
  await select('mission-ship');await select('mission-repair');
  await expect(app).toHaveAttribute('data-screen','game-ship');
  await select('ship-report');await expect(app).toHaveAttribute('data-screen','game-engineering-report');
  for(const [i,line] of lines.entries()){
   await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const r=document.documentElement,body=document.querySelector('#screen-body')!,b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
    return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<lines.length-1)await select('engineering-next');
  }
  const last=lines.at(-1)!,prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('engineering-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('engineering-previous');await expect(passage).toHaveText(lines.at(-2)!);
  await select('engineering-back');await expect(app).toHaveAttribute('data-screen','game-ship');
  expect(await raw()).toBe(original);
  await page.reload();await select('title-continue');
  expect(unwrap((await raw())!).state).toEqual(start);
  await select('mission-ship');await select('mission-repair');await select('ship-report');
  await expect(passage).toHaveText(lines[0]);
 });
}
