import {expect,test} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {AAPA_CHOICE_RESPONSES,AAPA_DIALOGUE} from '../../src/content/aapaDialogue';
import {wrap,unwrap} from '../../src/storage/save';
import {choose,step} from '../fixtures/aapaResume';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const dock of [false,true]){
 const mode=dock?'two':'one';
 test('AAPA '+(dock?'dock':'first gateway')+' arrival speaks only after committed travel ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  let start=choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3');
  if(dock){
   start=step(start,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
   start=step(start,{type:'JUMP',to:'aapa:courier'});
   start=choose(start,'ferryman.contact.4');
  }
  const id=dock?'ferryman.report.1':'call.depart.1';
  const to=dock?'aapa:supply':'aapa:courier';
  const response=AAPA_CHOICE_RESPONSES[id],line=response.line;
  await page.setViewportSize({width:1440,height:900});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-travel-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-travel-seeded','1');
   }
   const w=window as unknown as Window & {aapaTravelUtterances:string[]};
   w.aapaTravelUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.aapaTravelUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {aapaTravelUtterances:string[]}).aapaTravelUtterances);
  const passage=page.locator('.opening-narrative');
  await page.goto('./?aapaPreview=1');await select('title-continue');
  for(let i=0;i<8&&await page.locator('[data-id="mission-next"]').count();i++)await select('mission-next');
  expect((await spoken()).some(t=>t.includes(line))).toBe(false);
  await select('mission-depart');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-nav');
  const authorised=unwrap((await raw())!).state!;
  expect(authorised.inventory).toEqual(start.inventory);
  expect(authorised.director?.picks).toEqual(start.director?.picks);
  expect(authorised.director?.pendingTravel?.choice).toBe(id);
  await select('nav-'+to);await select('confirm-ok');
  if(dock){
   const interrupted=unwrap((await raw())!).state!;
   expect(interrupted.phase).toBe('encounter');
   expect(interrupted.director?.pendingTravel?.choice).toBe(id);
   expect(interrupted.director?.picks).toEqual(start.director?.picks);
   expect((await spoken()).some(t=>t.includes(line))).toBe(false);
   await select('dock-leave');
  }else if(await page.locator('#app').getAttribute('data-screen')==='game-nav'){
   await select('back-main');
  }
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-'+response.next);
  await expect(passage).toHaveText(line);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  const committed=await raw(),saved=unwrap(committed!).state!;
  expect(saved.nodeId).toBe(to);expect(saved.stats.jumps).toBe(start.stats.jumps+1);
  expect(saved.director?.picks.at(-1)?.choice).toBe(id);
  const prior=(await spoken()).filter(t=>t.includes(line)).length;
  await page.waitForTimeout(450);await select('mission-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(line)).length).toBeGreaterThan(prior);
  await select('mission-next');await expect(passage).toHaveText(AAPA_DIALOGUE[response.next][0]);
  await select('mission-previous');await expect(passage).toHaveText(line);
  expect(await raw()).toBe(committed);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
  await page.reload();await select('title-continue');await expect(passage).toHaveText(line);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  expect(unwrap((await raw())!).state).toEqual(saved);
 });
}
