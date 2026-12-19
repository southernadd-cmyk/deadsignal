import {expect,test} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {aapaCaptainLog} from '../../src/content/aapaCaptainLog';
import {wrap,unwrap} from '../../src/storage/save';
import {choose,step} from '../fixtures/aapaResume';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY04a captain’s log from '+(mode==='one'?'mission computer':'bridge')+' ('+mode+' switch)',async({page})=>{
  test.setTimeout(90000);
  let start=newGame({seed:42,difficulty:'story',mode:'aapa'});
  if(mode==='two')start=step(choose(start,'call.berth.3'),{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
  const lines=aapaCaptainLog(start);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-captain-log-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-captain-log-seeded','1');
   }
   const w=window as unknown as Window & {captainUtterances:string[]};
   w.captainUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.captainUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {captainUtterances:string[]}).captainUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const original=await raw(),source=mode==='one'?'game-mission-call.berth':'game-bridge';
  await expect(app).toHaveAttribute('data-screen',source);
  let sourceLine:string|null=null;
  if(mode==='one'){
   await select('mission-next');sourceLine=await passage.textContent();
   await select('mission-ship');await select('mission-captain-log');
  }else await select('br-captain-log');
  await expect(app).toHaveAttribute('data-screen','game-captain-log');
  for(const [i,line] of lines.entries()){
   await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const r=document.documentElement,body=document.querySelector('#screen-body')!;
    const b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
    return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<lines.length-1)await select('captain-next');
  }
  const last=lines.at(-1)!,prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('captain-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('captain-previous');await expect(passage).toHaveText(lines.at(-2)!);
  await select('captain-back');await expect(app).toHaveAttribute('data-screen',source);
  if(sourceLine)await expect(passage).toHaveText(sourceLine);
  expect(await raw()).toBe(original);
  await page.reload();await select('title-continue');
  expect(unwrap((await raw())!).state).toEqual(start);
  if(mode==='one'){await select('mission-ship');await select('mission-captain-log');}
  else await select('br-captain-log');
  await expect(passage).toHaveText(lines[0]);
 });
}
