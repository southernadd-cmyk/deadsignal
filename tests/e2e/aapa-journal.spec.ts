import {expect,test} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {choose} from '../fixtures/aapaResume';
import {endingPending} from '../fixtures/aapaEnding';
import {tradedAtDock} from '../fixtures/aapaTrading';
import {aapaJournalPages,type JournalSection} from '../../src/content/aapaJournal';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';
const key='deadsignal.save.expedition.current';

for(const mode of ['one','two'] as const){
 test('STORY04g ordered journal categories, free reading and reload ('+mode+' switch)',async({page})=>{
  test.setTimeout(150000);
  const start=mode==='one'?choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.2'):tradedAtDock();
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-journal-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-journal-seeded','1');
   }
   const w=window as unknown as Window & {journalUtterances:string[]};
   w.journalUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.journalUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {journalUtterances:string[]}).journalUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  const open=async()=>{
   if(mode==='one'){await select('mission-ship');await select('mission-journal');}
   else{await select('dock-more');await select('enc-journal');}
   await expect(app).toHaveAttribute('data-screen','game-journal');
  };
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const original=await raw();await open();
  for(const section of ['timeline','evidence','ship-log'] as JournalSection[]){
   const lines=aapaJournalPages(start,section);
   await select('journal-'+section);await expect(app).toHaveAttribute('data-screen','game-journal-archive');
   // Full timeline and evidence; the retained engine log can be long.
   const count=section==='ship-log'?Math.min(lines.length,3):lines.length;
   for(let i=0;i<count;i++){
    const line=lines[i];
    await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
    await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
    expect(await page.evaluate(()=>{
     const r=document.documentElement,body=document.querySelector('#screen-body')!,b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
     return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
    })).toBe(true);
    if(i<count-1)await select('journal-next');
   }
   const last=lines[count-1],prior=(await spoken()).filter(t=>t.includes(last)).length;
   await page.waitForTimeout(450);await select('journal-repeat');
   await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
   if(count>1){await select('journal-previous');await expect(passage).toHaveText(lines[count-2]);}
   await select('journal-back');await expect(app).toHaveAttribute('data-screen','game-journal');
   expect(await raw()).toBe(original);
  }
  await select('back-main');
  await expect(app).toHaveAttribute('data-screen',mode==='two'?'game-dock':'game-mission-call.depart');
  await page.reload();await select('title-continue');expect(unwrap((await raw())!).state).toEqual(start);
  await open();await select('journal-timeline');await expect(passage).toHaveText(aapaJournalPages(start,'timeline')[0]);
 });
}

test('STORY04g ended expedition retains accessible journal before starting over',async({page})=>{
 const ended=choose(endingPending('restore_independent'),'return.personal.1');
 await page.setViewportSize({width:1024,height:768});
 await seedSettings(page,{inputMode:'two',graphicsEnabled:false,textSize:26,speechEnabled:false});
 await page.addInitScript(({key,save})=>localStorage.setItem(key,save),{key,save:wrap(ended)});
 const select=(id:string)=>twoSwitch(page,id);
 const app=page.locator('#app'),passage=page.locator('.opening-narrative');
 const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
 await page.goto('./?aapaPreview=1');await select('title-continue');
 await select('db-ending-report');
 const original=await raw();
 await select('db-journal');await select('journal-evidence');
 const lines=aapaJournalPages(ended,'evidence');
 for(let i=0;i<lines.length-1;i++)await select('journal-next');
 await expect(passage).toHaveText(lines.at(-1)!);
 await select('journal-back');await select('back-main');
 await expect(app).toHaveAttribute('data-screen','game-debrief');
 expect(await raw()).toBe(original);
});
