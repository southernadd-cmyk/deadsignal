import {patrolVoices} from '../../src/content/battleVoices';
import { crewExchange } from '../../src/content/aapaExchanges';
import { expect,test } from '@playwright/test';
import { newGame,resolve } from '../../src/engine/game';
import { directorTravelChoice } from '../../src/engine/storyDirector';
import { AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES,aapaCombatAftermath } from '../../src/content/aapaDialogue';
import type { GameAction } from '../../src/engine/types';
import { wrap,unwrap,validateState } from '../../src/storage/save';
import { seedSettings,oneSwitch,twoSwitch } from './helpers';

// Travel through the actual public reducer, not a fabricated battle or history.
function crossing(){
 let s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 const step=(a:GameAction)=>{
  const r=resolve(s,a);
  expect(r.error,JSON.stringify(a)+' at '+s.director?.cursor.node).toBeNull();
  s=r.state;
  expect(validateState(s)).toBeNull();
 };
 const choose=(choiceId:string)=>step({type:'DIRECTOR_CHOOSE',choiceId});
 const depart=()=>{
  const leg=directorTravelChoice(s)!;
  expect(leg).not.toBeNull();
  step({type:'DIRECTOR_DEPART',choiceId:leg.id});
  step({type:'JUMP',to:leg.destination});
  if(s.phase==='encounter')step({type:'LEAVE'});
 };
 choose('call.berth.3');depart();
 choose('ferryman.contact.4');depart();
 choose('golden.offer.3');choose('golden.contract.2');depart();
 choose('labyrinth.entry.4');choose('labyrinth.workers.3');choose('labyrinth.audit.3');depart();
 choose('other.entry.3');choose('other.review.2');depart();
 expect(s.director?.cursor.node).toBe('shores.contact');
 return s;
}

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('AAPA combat handoff visible, spoken and repeatable ('+mode+' switch)',async({page})=>{
  const start=crossing();
  const exchange=crewExchange(start);
  expect(exchange).toHaveLength(3);
  await page.setViewportSize({width:1440,height:900});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-combat-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-combat-seeded','1');
   }
   const w=window as unknown as Window & {aapaHandoffUtterances:string[]};
   w.aapaHandoffUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.aapaHandoffUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const line=AAPA_CHOICE_RESPONSES['shores.contact.3'].line;
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {aapaHandoffUtterances:string[]}).aapaHandoffUtterances);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const body=page.locator('#screen-body');
  // The immediately preceding committed response can add a transmission to this scene.
  const seen:string[]=[];
  for(let i=0;i<=AAPA_DIALOGUE['shores.contact'].length+exchange.length;i++){
   seen.push(await body.locator('.opening-narrative').innerText());
   await expect(body).not.toContainText(line);
   if(!await page.locator('[data-id="mission-next"]').count())break;
   await select('mission-next');
  }
  expect((await spoken()).some(t=>t.includes(line))).toBe(false);
  expect(seen.slice(-exchange.length)).toEqual(exchange);
  await expect(page.locator('[data-id="mission-next"]')).toHaveCount(0);
  await select('mission-shores.contact.3');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-combat');
  const intro=body.locator('.combat-story-handoff');
  await expect(intro).toHaveCount(1);await expect(intro).toBeVisible();await expect(intro).toHaveText(line);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  const save=await raw();expect(save).not.toBeNull();
  const loaded=unwrap(save!).state!;
  expect(loaded.phase).toBe('combat');expect(loaded.combat?.enemy.defId).toBe('aapa_patrol');
  expect(loaded.director?.picks.at(-1)?.choice).toBe('shores.contact.3');
  await select('c-plan');
  const prior=(await spoken()).filter(t=>t.includes(line)).length;
  await page.waitForTimeout(450);
  await select('c-repeat-handoff');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(line)).length).toBeGreaterThan(prior);
  expect(await raw()).toBe(save);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
  await page.reload();await select('title-continue');
  await expect(intro).toHaveText(line);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  expect(unwrap((await raw())!).state).toEqual(loaded);
 });
}

// Use actual resolved reducer saves, with deterministic battle fixtures, to test the
// presentation separately from the existing combat-order browser suite.
for(const outcome of ['victory','retreat'] as const){
 test('AAPA '+outcome+' aftermath visible, spoken and replayable',async({page})=>{
  const start=resolve(crossing(),{type:'DIRECTOR_CHOOSE',choiceId:'shores.contact.3'});
  expect(start.error).toBeNull();
  const fight=start.state;
  if(outcome==='victory'){fight.combat!.enemy.hull=1;fight.combat!.enemy.shield=0;}
  else fight.combat!.intent={...fight.combat!.intent,kind:'recharge',name:'Recharge',amount:1};
  const order:Extract<GameAction,{type:'QUEUE'}>['order']=outcome==='victory'?{kind:'fire',target:'hull'}:{kind:'retreat',to:'aapa:vault'};
  const queued=resolve(fight,{type:'QUEUE',order});expect(queued.error).toBeNull();
  const result=resolve(queued.state,{type:'COMMIT'});expect(result.error).toBeNull();
  const s=result.state;
  const scene=outcome==='victory'?'shores.victory':'vault.arrival';
  expect(s.director?.cursor.node).toBe(scene);
  expect(s.director?.battleReport?.detail).toBe(outcome);
  expect(validateState(s)).toBeNull();
  const report=aapaCombatAftermath(s).at(-1)!;
  expect(report).toContain('At encounter resolution, hull '+s.ship.hull+' of '+s.ship.hullMax);
  await page.setViewportSize({width:1440,height:900});
  const mode=outcome==='victory'?'two':'one';
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-aftermath-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-aftermath-seeded','1');
   }
   const w=window as unknown as Window & {aapaAftermathUtterances:string[]};
   w.aapaAftermathUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.aapaAftermathUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(s)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {aapaAftermathUtterances:string[]}).aapaAftermathUtterances);
  await page.goto('./?aapaPreview=1');await select('title-continue');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-'+scene);
  const passage=page.locator('.opening-narrative');
  await expect(passage).toHaveText(outcome==='victory'?AAPA_DIALOGUE['shores.victory'][0]:AAPA_DIALOGUE['shores.retreat'][0]);
  const before=await raw();
  const voices=patrolVoices(s);
  expect(voices.length).toBeGreaterThan(0);
  const sequence=[...AAPA_DIALOGUE[outcome==='victory'?'shores.victory':'shores.retreat'],...voices,report];
  for(const line of sequence.slice(1)){
   await select('mission-next');
   await expect(passage).toHaveText(line);
   await expect(passage).toBeInViewport({ratio:1});
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
  }
  await expect(passage).toHaveText(report);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(report))).toBe(true);
  const prior=(await spoken()).filter(t=>t.includes(report)).length;
  await page.waitForTimeout(450);await select('mission-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(report)).length).toBeGreaterThan(prior);
  if(outcome==='retreat'){
   for(const line of [AAPA_CHOICE_RESPONSES['shores.retreat.1'].line,
    ...AAPA_DIALOGUE['shores.exit'],AAPA_CHOICE_RESPONSES['shores.exit.1'].line,
    ...AAPA_DIALOGUE['vault.arrival']]){
    await select('mission-next');
    await expect(passage).toHaveText(line);
    await expect(passage).toBeInViewport({ratio:1});
    await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   }
  }
  expect(await raw()).toBe(before);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
  await page.reload();await select('title-continue');
  expect(unwrap((await raw())!).state?.director?.battleReport).toEqual(s.director!.battleReport);
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-'+scene);
 });
}
