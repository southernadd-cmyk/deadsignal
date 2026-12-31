import {expect,test} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {captainBrief} from '../../src/content/captainBrief';
import {wrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('ordinary campaign captain’s log is readable and free ('+mode+' switch)',async({page})=>{
  const start=newGame({seed:42,difficulty:'story',mode:'campaign'});
  start.phase='bridge';start.encounter!.done=true;start.narrative.push('opening');
  start.ship.oxygen=2;start.inventory.supplies=0;
  const lines=captainBrief(start);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('captain-brief-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('captain-brief-seeded','1');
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
  await page.goto('./');await select('title-continue');
  await expect(app).toHaveAttribute('data-screen','game-bridge');
  const original=await raw();
  await select('br-journal');await select('journal-captain-log');
  await expect(app).toHaveAttribute('data-screen','game-captain-log');
  for(const [i,line] of lines.entries()){
   await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const b=document.querySelector('#screen-body')!.getBoundingClientRect(),p=document.querySelector('.opening-narrative')!.getBoundingClientRect();
    return document.documentElement.scrollWidth<=innerWidth+2&&document.documentElement.scrollHeight<=innerHeight+2&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<lines.length-1)await select('captain-next');
  }
  await select('captain-previous');await expect(passage).toHaveText(lines.at(-2)!);
  await select('captain-back');await expect(app).toHaveAttribute('data-screen','game-journal');
  await select('back-main');await expect(app).toHaveAttribute('data-screen','game-bridge');
  expect(await raw()).toBe(original);
 });
}
