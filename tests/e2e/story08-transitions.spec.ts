import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { choose, startEncounter } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

import pack from '../../content/dead-signal/encounters.content01.json' with { type: 'json' };

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page, {textSize:26});
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07c-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07c-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
  if (await page.locator('[data-id=opening-skip]').count()) await twoSwitch(page, 'opening-skip');
}



const compact = (text:string) => text.replace(/\s+/g, '');

// Exercise real reader navigation, including the return to the active encounter.
async function checkReader(page:Page, expected:string[]) {
  await twoSwitch(page,'__reader-open');
  const body=page.locator('#screen-body');
  const sheet=body.locator('.reader-sheet');
  await expect(sheet).toBeVisible();
  const count=Number(await body.getAttribute('data-total-pages'));
  expect(count).toBeGreaterThan(0);
  let all='';
  for(let index=1;index<=count;index++){
    if(index>1) await twoSwitch(page,'__reader-next');
    await expect(body).toHaveAttribute('data-current-page',String(index));
    const part=await sheet.innerText();
    expect(part.trim()).not.toBe('');
    all+=part;
    const fits=await sheet.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=-1 && r.bottom<=innerHeight+1 && r.left>=-1 && r.right<=innerWidth+1 &&
        el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1;
    });
    expect(fits,'Reader page '+index+' of '+count).toBe(true);
  }
  for(const line of expected) expect(compact(all)).toContain(compact(line));
  if(count>1){
    await twoSwitch(page,'__reader-previous');
    await expect(body).toHaveAttribute('data-current-page',String(count-1));
  }
  await twoSwitch(page,'__reader-close');
  await expect(sheet).toHaveCount(0);
}

const cases = [
  {id:'c01_061',choice:'c2',kind:'resolved'},
  {id:'c01_001',choice:'c1',kind:'followup'},
  {id:'c01_051',choice:'c3',kind:'combat'},
];
for(const [width,height] of [[1280,720],[390,844]]) for(const item of cases){
  test('STORY08d enlarged '+item.kind+' transition at '+width+'x'+height,async({page})=>{
    await page.setViewportSize({width,height});
    const state=newGame({seed:5,difficulty:'story',mode:'campaign'});
    const rng=new Rng(1);
    startEncounter(state,[],item.id,rng);
    state.stats.jumps=1;
    const encounter=pack.encounters.find(e=>e.id===item.id)!;
    const choice=encounter.scenes[0].choices.find(c=>c.id===item.choice)!;
    await loadSave(page,state);
    await expect(page.locator('html')).toHaveCSS('font-size','26px');
    await twoSwitch(page,'ch-'+item.choice);
    if(choice.confirm) await twoSwitch(page,'confirm-ok');
    expect(choose(state,[],item.choice,rng)).toBeNull();
    const result=state.encounter!.resultText;
    expect(result).toBeTruthy();
    const expected=[result!];
    if(item.kind==='followup') expected.push(encounter.scenes[1].text);
    if(item.kind==='combat'){
      await expect(page.locator('.combat-story-handoff')).toContainText(result!);
    } else {
      await expect(page.locator('#screen-body .result')).toContainText(result!);
    }
    await checkReader(page,expected);
    if(item.kind==='combat'){
      await twoSwitch(page,'c-plan');
      await twoSwitch(page,'c-repeat-handoff');
      await expect(page.locator('.combat-story-handoff')).toContainText(result!);
    } else if(item.kind==='followup'){
      await twoSwitch(page,'ch-leave');
      await expect(page.locator('[data-id="enc-continue"]')).toBeVisible();
    } else {
      await twoSwitch(page,'enc-continue');
      await expect(page.locator('[data-id="br-nav"]')).toBeVisible();
    }
  });
}
