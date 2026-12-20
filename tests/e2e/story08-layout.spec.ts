import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { startEncounter } from '../../src/engine/encounter';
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
    async function checkLayout(selector:string) {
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
    for (const line of scene.text.split('\n').filter(Boolean)) await expect(page.locator('.theatre-dialogue .dialogue-text')).toContainText(line);
    await checkLayout('.theatre-dialogue .dialogue-text p');
    await twoSwitch(page,'ch-c2');
    await expect(page.locator('.theatre-dialogue .result')).toContainText('A quieter shift');
    await checkLayout('.theatre-dialogue .result p');
    await twoSwitch(page,'enc-continue');
    await expect(page.locator('[data-id="br-nav"]')).toBeVisible();
  });
}
