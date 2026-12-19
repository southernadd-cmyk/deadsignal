import {expect,test} from '@playwright/test';
import {tradedAtDock,brokerGift,availableHardware} from '../fixtures/aapaTrading';
import {aapaTradeLog} from '../../src/content/aapaTrading';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY04d trade receipts and free reading ('+mode+' switch)',async({page})=>{
  test.setTimeout(120000);
  const start=mode==='two'?tradedAtDock():brokerGift('gift.offer.1');
  const lines=aapaTradeLog(start);
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-trade-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-trade-seeded','1');
   }
   const w=window as unknown as Window & {tradeUtterances:string[]};
   w.tradeUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.tradeUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {tradeUtterances:string[]}).tradeUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const original=await raw();
  if(mode==='two'){
   await expect(app).toHaveAttribute('data-screen','game-dock');
   await select('dock-gear');await select('hw-shop');
   await select('hw-buy-'+availableHardware(start));await select('confirm-cancel');
   expect(await raw()).toBe(original);
   await select('__back');await select('__back');
   await select('dock-more');await select('dock-trade-log');
  }else{
   await select('mission-ship');await select('mission-captain-log');await select('captain-trade');
  }
  await expect(app).toHaveAttribute('data-screen','game-trade-log');
  for(const [i,line] of lines.entries()){
   await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const r=document.documentElement,body=document.querySelector('#screen-body')!,b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
    return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<lines.length-1)await select('trade-next');
  }
  const last=lines.at(-1)!,prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('trade-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('trade-previous');await expect(passage).toHaveText(lines.at(-2)!);
  await select('trade-back');await expect(app).toHaveAttribute('data-screen',mode==='two'?'game-dock':'game-captain-log');
  expect(await raw()).toBe(original);
  await page.reload();await select('title-continue');expect(unwrap((await raw())!).state).toEqual(start);
  if(mode==='two'){await select('dock-more');await select('dock-trade-log');}
  else{await select('mission-ship');await select('mission-captain-log');await select('captain-trade');}
  await expect(passage).toHaveText(lines[0]);
 });
}
