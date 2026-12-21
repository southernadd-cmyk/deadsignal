import {expect,test} from '@playwright/test';
import {AAPA_CHOICE_RESPONSES} from '../../src/content/aapaDialogue';
import {tacticalFight,tacticalRoundTwo} from '../fixtures/aapaTactics';
import {step} from '../fixtures/aapaResume';
import {aapaTacticalBrief,aapaTacticalCue} from '../../src/content/aapaTactics';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
 test('STORY04f tactical briefing, pending orders and committed report ('+mode+' switch)',async({page})=>{
  test.setTimeout(150000);
  const start=mode==='one'?tacticalRoundTwo():tacticalFight();
  const planned=step(start,{type:'QUEUE',order:{kind:'brace'}});
  const lines=aapaTacticalBrief(planned);
  const patrol=AAPA_CHOICE_RESPONSES['shores.contact.3'].line;
  const firstRound=planned.combat!.round===1;
  expect(lines.filter(line=>line===patrol)).toHaveLength(firstRound?1:0);
  if(firstRound)expect(lines[1]).toBe(patrol);
  expect(lines[firstRound?2:1]).toContain('The custody dispute remains unresolved.');
  await page.setViewportSize(mode==='one'?{width:1440,height:900}:{width:1024,height:768});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:mode==='two'?26:18,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('aapa-tactics-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('aapa-tactics-seeded','1');
   }
   const w=window as unknown as Window & {tacticalUtterances:string[]};
   w.tacticalUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.tacticalUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {tacticalUtterances:string[]}).tacticalUtterances);
  const app=page.locator('#app'),passage=page.locator('.opening-narrative');
  const open=async()=>{
   await select('c-plan');
   if(!await page.locator('[data-id="c-inspect"]').count())await select('__more');
   await select('c-inspect');await expect(app).toHaveAttribute('data-screen','game-tactical-briefing');
  };
  await page.goto('./?aapaPreview=1');await select('title-continue');
  await expect(app).toHaveAttribute('data-screen','game-combat');
  const cue=aapaTacticalCue(start)!;
  await expect(page.locator('.combat-tactical-story')).toBeVisible();
  await expect(page.locator('.combat-tactical-story')).toHaveText(cue);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(cue))).toBe(true);
  await select('c-defend');await select('o--kind-brace-');
  const queued=await raw();expect(unwrap(queued!).state).toEqual(planned);
  // Cancel a commit with an unused command point; no execution or save change.
  await select('c-commit');await select('confirm-cancel');expect(await raw()).toBe(queued);
  await open();
  for(const [i,line] of lines.entries()){
   await expect(passage).toBeVisible();await expect(passage).toHaveText(line);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
   expect(await page.evaluate(()=>{
    const r=document.documentElement,body=document.querySelector('#screen-body')!,b=body.getBoundingClientRect(),p=body.querySelector('.opening-narrative')!.getBoundingClientRect();
    return r.scrollHeight<=innerHeight+2&&r.scrollWidth<=innerWidth+2&&body.scrollTop===0&&p.bottom<=b.bottom+2&&p.right<=b.right+2;
   })).toBe(true);
   if(i<lines.length-1)await select('tactical-next');
  }
  const last=lines.at(-1)!,prior=(await spoken()).filter(t=>t.includes(last)).length;
  await page.waitForTimeout(450);await select('tactical-repeat');
  await expect.poll(async()=> (await spoken()).filter(t=>t.includes(last)).length).toBeGreaterThan(prior);
  await select('tactical-previous');await expect(passage).toHaveText(lines.at(-2)!);
  await select('tactical-back');await expect(app).toHaveAttribute('data-screen','game-combat');
  expect(await raw()).toBe(queued);
  await page.reload();await select('title-continue');expect(unwrap((await raw())!).state).toEqual(planned);
  await open();await expect(passage).toHaveText(lines[0]);
  await select('tactical-back');await select('c-plan');await select('c-undo');
  const undone=unwrap((await raw())!).state!;
  expect(undone.combat!.queued).toEqual([]);
  expect(undone.combat!.round).toBe(start.combat!.round);
  expect(undone.combat!.lastReport).toEqual(start.combat!.lastReport);
  if(mode==='two'){
   const committed=step(undone,{type:'COMMIT'});
   await select('__back');await select('c-commit');await select('confirm-ok');
   expect(unwrap((await raw())!).state).toEqual(committed);
   const next=aapaTacticalCue(committed)!;
   await expect(page.locator('.combat-tactical-story')).toHaveText(next);
   await expect.poll(async()=> (await spoken()).some(t=>t.includes(next))).toBe(true);
  }
 });
}
