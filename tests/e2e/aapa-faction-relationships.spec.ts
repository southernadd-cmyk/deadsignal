import {expect,test} from '@playwright/test';
import {aapaJournalPages} from '../../src/content/aapaJournal';
import {wrap,unwrap} from '../../src/storage/save';
import {memorySnapshots,brokerMemory} from '../fixtures/aapaCharacterMemory';
import {choose} from '../fixtures/aapaResume';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY05d faction relationships journal ('+mode+' switch)',async({page})=>{
  test.setTimeout(120000);
  const start=mode==='one'?memorySnapshots('isolate_cooperative')['return.report']:choose(brokerMemory('gift.offer.1'),'vault.gift.2');
  const pages=aapaJournalPages(start,'relationships');
  expect(pages.length).toBeGreaterThan(3);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-factions-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-factions-seeded','1');
   }
   const w=window as unknown as Window & {factionUtterances:string[]};w.factionUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.factionUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {factionUtterances:string[]}).factionUtterances);
  const open=async()=>{
   await select('mission-ship');await select('mission-journal');
   await expect(page.locator('#app')).toHaveAttribute('data-screen','game-journal');
   await select('journal-relationships');await expect(page.locator('#app')).toHaveAttribute('data-screen','game-journal-archive');
  };
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const original=await raw();await open();
  const passage=page.locator('.opening-narrative');
  for(const [i,line] of pages.entries()){
   await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const d=document.documentElement,b=document.querySelector('#screen-body')!.getBoundingClientRect(),p=document.querySelector('.opening-narrative')!.getBoundingClientRect();
    return d.scrollHeight<=innerHeight+2&&d.scrollWidth<=innerWidth+2&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<pages.length-1)await select('journal-next');
  }
  const last=pages.at(-1)!,count=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('journal-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(count);
  await select('journal-previous');await expect(passage).toHaveText(pages.at(-2)!);
  await select('journal-back');await select('back-main');expect(await raw()).toBe(original);
  await page.reload();await select('title-continue');expect(unwrap((await raw())!).state).toEqual(start);
  await open();await expect(passage).toHaveText(pages[0]);
 });
}
