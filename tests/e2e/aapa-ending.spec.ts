import {expect,test} from '@playwright/test';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES} from '../../src/content/aapaDialogue';
import {wrap,unwrap} from '../../src/storage/save';
import {endingPending,endingIds} from '../fixtures/aapaEnding';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const [index,ending] of endingIds.entries()){
 const mode=index===0||index===4?'one':'two';
 test('AAPA '+ending+' ending commits, speaks and replays ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  const start=endingPending(ending);
  const expected=[AAPA_CHOICE_RESPONSES['return.personal.1'].line,...AAPA_DIALOGUE['return.'+ending]];
  await page.setViewportSize({width:1440,height:900});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-ending-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-ending-seeded','1');
   }
   const w=window as unknown as Window & {aapaEndingUtterances:string[]};
   w.aapaEndingUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.aapaEndingUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {aapaEndingUtterances:string[]}).aapaEndingUtterances);
  await page.goto('./?aapaPreview=1');await select('title-continue');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-return.personal');
  const passage=page.locator('.opening-narrative');
  const pending=await raw();
  for(let i=0;i<8&&await page.locator('[data-id="mission-next"]').count();i++)await select('mission-next');
  expect(await raw()).toBe(pending);
  expect((await spoken()).some(t=>t.includes(expected[1]))).toBe(false);
  await select('mission-return.personal.1');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-debrief');
  const committed=await raw(),saved=unwrap(committed!).state!;
  expect(saved.phase).toBe('ended');expect(saved.director?.cursor.node).toBe('return.'+ending);
  expect(saved.inventory).toEqual(start.inventory);expect(saved.stats).toEqual(start.stats);
  for(const [i,line] of expected.entries()){
   await expect(passage).toHaveText(line);
   await expect(passage).toBeVisible();
   await expect(passage).toBeInViewport({ratio:1});
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
   if(i<expected.length-1)await select('db-ending-next');
  }
  const last=expected.at(-1)!;
  const prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('db-ending-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('db-ending-previous');await expect(passage).toHaveText(expected[1]);
  await select('db-ending-report');
  await expect(page.locator('#screen-body')).toContainText('Run statistics');
  await select('db-ending-read');await expect(passage).toHaveText(expected[0]);
  expect(await raw()).toBe(committed);
  await page.reload();await select('title-continue');
  await expect(passage).toHaveText(expected[0]);
  expect(unwrap((await raw())!).state).toEqual(saved);
 });
}
