import { expect,test } from '@playwright/test';
import { newGame,resolve } from '../../src/engine/game';
import { directorTravelChoice } from '../../src/engine/storyDirector';
import { AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES } from '../../src/content/aapaDialogue';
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
  },{key,save:wrap(crossing())});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const line=AAPA_CHOICE_RESPONSES['shores.contact.3'].line;
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {aapaHandoffUtterances:string[]}).aapaHandoffUtterances);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  await page.goto('./?aapaPreview=1');await select('title-continue');
  const body=page.locator('#screen-body');
  // The immediately preceding committed response can add a transmission to this scene.
  for(let i=0;i<=AAPA_DIALOGUE['shores.contact'].length;i++){
   await expect(body).not.toContainText(line);
   if(!await page.locator('[data-id="mission-next"]').count())break;
   await select('mission-next');
  }
  expect((await spoken()).some(t=>t.includes(line))).toBe(false);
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
