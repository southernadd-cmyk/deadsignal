import {expect,test} from '@playwright/test';
import {earlierDecisionRoute} from '../fixtures/aapaConsequences';
import {aapaEarlierDecisionLines} from '../../src/content/aapaConsequences';
import {aapaMissionLines} from '../../src/content/aapaDialogue';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY05b earlier choice transmissions are visible, spoken and free ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  const start=earlierDecisionRoute(mode==='one'?'installed':'held').report;
  const prior=aapaMissionLines(start.director!.cursor.node,start.director!.picks);
  const reaction=aapaEarlierDecisionLines(start);
  expect(reaction).toHaveLength(2);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-earlier-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-earlier-seeded','1');
   }
   const w=window as unknown as Window & {earlierUtterances:string[]};w.earlierUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.earlierUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {earlierUtterances:string[]}).earlierUtterances);
  await page.goto('./?aapaPreview=1');await select('title-continue');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-vault.report');
  const passage=page.locator('.opening-narrative'),original=await raw();
  for(let i=0;i<prior.length;i++)await select('mission-next');
  for(const [i,line] of reaction.entries()){
   await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const d=document.documentElement,b=document.querySelector('#screen-body')!.getBoundingClientRect(),p=document.querySelector('.opening-narrative')!.getBoundingClientRect();
    return d.scrollHeight<=innerHeight+2&&d.scrollWidth<=innerWidth+2&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<reaction.length-1)await select('mission-next');
  }
  const last=reaction.at(-1)!,count=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('mission-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(count);
  await select('mission-previous');await expect(passage).toHaveText(reaction[0]);
  expect(await raw()).toBe(original);
  await page.reload();await select('title-continue');
  expect(unwrap((await raw())!).state).toEqual(start);
  for(let i=0;i<prior.length;i++)await select('mission-next');
  await expect(passage).toHaveText(reaction[0]);
 });
}
