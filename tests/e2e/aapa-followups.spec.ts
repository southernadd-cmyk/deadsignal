import {expect,test} from '@playwright/test';
import {aapaFollowupEntries} from '../../src/content/aapaFollowups';
import {wrap,unwrap} from '../../src/storage/save';
import {tradeFollowup} from '../fixtures/aapaFollowups';
import {patrolRetreated} from '../fixtures/aapaCrew';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY05f optional acknowledgement persists exactly once ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  const start=mode==='one'?tradeFollowup():patrolRetreated();
  const entries=aapaFollowupEntries(start),index=entries.findIndex(e=>e.canAcknowledge),entry=entries[index];
  expect(index).toBeGreaterThanOrEqual(0);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-followup-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-followup-seeded','1');
   }
   const w=window as unknown as Window & {followupUtterances:string[]};w.followupUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.followupUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {followupUtterances:string[]}).followupUtterances);
  const passage=page.locator('.opening-narrative');
  const open=async()=>{
   await select('mission-ship');await select('mission-journal');await select('journal-followups');
   await expect(page.locator('#app')).toHaveAttribute('data-screen','game-journal-archive');
   for(let i=0;i<=index;i++)await select('journal-next');
  };
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const before=await raw();await open();await expect(passage).toHaveText(entry.text);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(entry.text))).toBe(true);
  expect(await page.evaluate(()=>{
   const d=document.documentElement,b=document.querySelector('#screen-body')!.getBoundingClientRect(),p=document.querySelector('.opening-narrative')!.getBoundingClientRect();
   return d.scrollHeight<=innerHeight+2&&d.scrollWidth<=innerWidth+2&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
  })).toBe(true);
  await select('journal-previous');await select('journal-next');
  await expect(passage).toHaveText(entry.text);expect(await raw()).toBe(before);
  await select('followup-ack');await expect(passage).toContainText('Acknowledged.');
  await expect(page.locator('[data-id="followup-ack"]')).toHaveCount(0);
  const committed=await raw(),saved=unwrap(committed!).state!,expected=structuredClone(start);
  expected.storyDispatch.opportunities.find(o=>o.sourceSequence===entry.sourceSequence)!.status='consumed';
  expect(saved).toEqual(expected);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes('Acknowledged.'))).toBe(true);
  await select('journal-back');await select('back-main');expect(await raw()).toBe(committed);
  await page.reload();await select('title-continue');await open();
  await expect(passage).toContainText('Acknowledged.');
  await expect(page.locator('[data-id="followup-ack"]')).toHaveCount(0);
  expect(unwrap((await raw())!).state).toEqual(expected);
 });
}
