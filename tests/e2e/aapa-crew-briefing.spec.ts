import {expect,test} from '@playwright/test';
import {unavailableCrew,crewAtDock} from '../fixtures/aapaCrew';
import {aapaCrewBriefing} from '../../src/content/aapaCrew';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY04e available crew check-ins ('+mode+' switch)',async({page})=>{
  test.setTimeout(120000);
  const start=mode==='one'?unavailableCrew():crewAtDock();
  const entries=aapaCrewBriefing(start);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-crew-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-crew-seeded','1');
   }
   const w=window as unknown as Window & {crewUtterances:string[]};
   w.crewUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.crewUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {crewUtterances:string[]}).crewUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  const open=async()=>{
   if(mode==='one'){await select('mission-ship');await select('mission-crew');}
   else{await select('dock-more');await select('enc-crew');}
   await expect(app).toHaveAttribute('data-screen','game-crew');
   await select('cr-briefing');await expect(app).toHaveAttribute('data-screen','game-crew-briefing');
  };
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const original=await raw();await open();
  for(const [i,entry] of entries.entries()){
   const line=entry.text;
   await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const r=document.documentElement,body=document.querySelector('#screen-body')!,b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
    return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<entries.length-1)await select('brief-next');
  }
  if(mode==='one'){
   expect((await spoken()).some(t=>t.includes('Ivo Chen:')||t.includes('Nia Okafor:'))).toBe(false);
  }else expect((await spoken()).some(t=>t.includes('Sana Mori:'))).toBe(true);
  const last=entries.at(-1)!.text,prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('brief-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('brief-previous');await expect(passage).toHaveText(entries.at(-2)!.text);
  await select('brief-back');await expect(app).toHaveAttribute('data-screen','game-crew');
  expect(await raw()).toBe(original);
  await page.reload();await select('title-continue');expect(unwrap((await raw())!).state).toEqual(start);
  await open();await expect(passage).toHaveText(entries[0].text);
 });
}
