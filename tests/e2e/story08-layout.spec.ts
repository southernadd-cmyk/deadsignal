import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { startEncounter, visibleChoices } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

import pack from '../../content/dead-signal/encounters.content01.json' with { type: 'json' };

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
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



for (const [width,height] of [[1280,720],[390,844]]) {
  test('STORY08b crew encounter and result at '+width+'x'+height, async ({page}) => {
    await page.setViewportSize({width,height});
    const state = newGame({seed:5,difficulty:'story',mode:'campaign'});
    startEncounter(state, [], 'c01_061', new Rng(1));
    await loadSave(page,state);
    const scene = pack.encounters.find(e=>e.id==='c01_061')!.scenes[0];
    const art = page.locator('.theatre-art');
    await expect(art).toBeVisible();
    await expect.poll(()=>art.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    for (const line of scene.text.split('\n').filter(Boolean)) await expect(page.locator('.theatre-dialogue .dialogue-text')).toContainText(line);
    await checkLayout(page,'.theatre-dialogue .dialogue-text p');
    await twoSwitch(page,'ch-c2');
    await expect(page.locator('.theatre-dialogue .result')).toContainText('A quieter shift');
    await checkLayout(page,'.theatre-dialogue .result p');
    await twoSwitch(page,'enc-continue');
    await expect(page.locator('[data-id="br-nav"]')).toBeVisible();
  });
}

async function checkLayout(page:Page, selector:string) {
  await expect(page.locator(selector).first()).toBeVisible();
  const problems = await page.evaluate(sel=>{
    const issues:string[]=[];
    const box=(q:string)=>document.querySelector(q)!.getBoundingClientRect();
    const image=box('.theatre-visual'), script=box('.theatre-script');
    if(image.right>script.left+1 && image.bottom>script.top+1) issues.push('art overlaps story');
    for(const el of document.querySelectorAll<HTMLElement>(sel+', #menu .act-label')) {
      const range=document.createRange();
      range.selectNodeContents(el);
      const bounds=range.getBoundingClientRect();
      if(!bounds.width || bounds.left < -1 || bounds.top < -1 || bounds.bottom>innerHeight+1 || bounds.right>innerWidth+1)
        issues.push('outside viewport: '+el.innerText);
      for(let parent:HTMLElement|null=el; parent; parent=parent.parentElement) {
        const rect=parent.getBoundingClientRect(), style=getComputedStyle(parent);
        if((style.overflowY!=='visible' && (bounds.bottom>rect.bottom+2 || bounds.top<rect.top-2)) ||
           (style.overflowX!=='visible' && (bounds.right>rect.right+2 || bounds.left<rect.left-2))) {
          issues.push('clipped by '+parent.className+': '+el.innerText);
          break;
        }
      }
    }
    return issues;
  },selector);
  expect(problems).toEqual([]);
}

const scenes = pack.encounters.flatMap(enc => enc.scenes.map(scene => ({id:enc.id,scene})));
for (const [width,height] of [[1280,720],[390,844]]) {
  // Bound retry cost and report each failing scene by its content ID.
  for (let offset=0; offset<scenes.length; offset+=22) {
    test('STORY08c live encounters '+(offset+1)+'–'+Math.min(offset+22,scenes.length)+' at '+width+'x'+height, async ({page})=>{
      expect(pack.encounters).toHaveLength(100);
      expect(scenes.length).toBeGreaterThanOrEqual(110);
      await page.setViewportSize({width,height});
      await seedSettings(page);
      await page.goto('./');
      for(const {id,scene} of scenes.slice(offset,offset+22)) {
        await test.step(id+' / '+scene.id,async()=>{
          const state=newGame({seed:5,difficulty:'story',mode:'campaign'});
          startEncounter(state,[],id,new Rng(1));
          state.encounter!.sceneId=scene.id;
          state.stats.jumps=1;
          const choices=visibleChoices(state);
          expect(choices.length).toBeGreaterThan(0);
          await page.evaluate(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(state));
          await page.reload();
          await expect(page.locator('[data-id="title-continue"]')).toBeVisible();
          await twoSwitch(page,'title-continue');
          const art=page.locator('.theatre-art');
          await expect(art).toBeVisible();
          await art.evaluate(el=>(el as HTMLImageElement).decode());
          await page.evaluate(()=>document.fonts.ready.then(()=>true));
          // Recruitment scenes also render a separate crew transmission.
          // Check the authored lines in the shared container, then measure every paragraph below.
          const dialogue=page.locator('.theatre-dialogue .encounter-view');
          for(const line of scene.text.split('\n').filter(Boolean)) await expect(dialogue).toContainText(line);
          for(const choice of choices) {
            const label=page.locator('#menu [data-id="ch-'+choice.id+'"] .act-label');
            await expect(label).toBeVisible();
            await expect(label).toContainText(choice.label);
          }
          await checkLayout(page,'.theatre-script #screen-title, .theatre-dialogue .dialogue-text p');
        });
      }
    });
  }
}
