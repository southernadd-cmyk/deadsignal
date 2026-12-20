import {expect,test} from '@playwright/test';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES} from '../../src/content/aapaDialogue';
import {wrap,unwrap} from '../../src/storage/save';
import {choose,step,suspendedAt} from '../fixtures/aapaResume';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('AAPA optional return resets paging and speaks committed line ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  // First optional return has two pages. Enter the second from its last page.
  let start=step(suspendedAt('golden.depart'),{type:'DIRECTOR_OPTIONAL',episodeId:'04'});
  start=choose(choose(start,'lotus.clinic.3'),'lotus.end.1');
  const line=AAPA_CHOICE_RESPONSES['gift.end.1'].line;
  await page.setViewportSize({width:1440,height:900});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-resume-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-resume-seeded','1');
   }
   const w=window as unknown as Window & {aapaResumeUtterances:string[]};
   w.aapaResumeUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.aapaResumeUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {aapaResumeUtterances:string[]}).aapaResumeUtterances);
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const passage=page.locator('.opening-narrative');
  await expect(passage).toHaveText(AAPA_CHOICE_RESPONSES['lotus.end.1'].line);
  for(const transmission of AAPA_DIALOGUE['golden.depart']){
   await select('mission-next');
   await expect(passage).toHaveText(transmission);
   await expect(passage).toBeInViewport({ratio:1});
  }
  await select('mission-optional');await select('mission-ep-05');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-gift.offer');
  while(await page.locator('[data-id="mission-next"]').count())await select('mission-next');
  await select('mission-gift.offer.3');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-gift.end');
  while(await page.locator('[data-id="mission-next"]').count())await select('mission-next');
  expect((await spoken()).some(t=>t.includes(line))).toBe(false);
  const pending=unwrap((await raw())!).state!;
  await select('mission-gift.end.1');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-golden.depart');
  await expect(passage).toHaveText(line);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  const committed=await raw();
  const returned=unwrap(committed!).state!;
  expect(returned.director?.picks.at(-1)?.resumeTo).toBe('golden.depart');
  expect(returned.inventory).toEqual(pending.inventory);
  const prior=(await spoken()).filter(t=>t.includes(line)).length;
  await page.waitForTimeout(450);await select('mission-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(line)).length).toBeGreaterThan(prior);
  await select('mission-next');await select('mission-previous');
  await expect(passage).toHaveText(line);
  expect(await raw()).toBe(committed);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
  await page.reload();await select('title-continue');
  await expect(passage).toHaveText(line);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  expect(unwrap((await raw())!).state).toEqual(returned);
 });
}
