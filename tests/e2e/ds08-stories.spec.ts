/**
 * DS08-2: CONTENT02 side stories through the real UI with switch input only (automated key
 * events, not physical switches): bridge notice → quest → Later → resume → finish → pair
 * event → journal → crew trust.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import { SECTORS } from '../../src/content/sectors';
import { STORIES } from '../../src/content/stories';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { oneSwitch, seedSettings, twoSwitch } from './helpers';

function sector2(): GameState {
  let s = newGame({ seed: 8, difficulty: 'standard', mode: 'campaign' });
  s.phase = 'bridge';
  s.encounter!.done = true;
  s.nodeId = 'the_drift:exit';
  s.visited.push('the_drift:dock', 'the_drift:exit');
  s = resolve(s, { type: 'NEXT_SECTOR' }).state;
  s.phase = 'bridge';
  s.encounter!.done = true;
  s.visited.push(Object.keys(SECTORS.the_shattered_relay.nodes)[1]);
  s.crew[0].level = 2;
  return s;
}

async function loadSave(page: Page, s: GameState, settings: Record<string, unknown> = {}) {
  await seedSettings(page, settings);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds08-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds08-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
}

const title = (page: Page) => page.locator('h1#screen-title');

test.describe('DS08 side stories, switch only', () => {
  test('two switches: quest, Later, resume after reload, finish; pair event; journal and trust', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await loadSave(page, sector2());
    await twoSwitch(page, 'title-continue');
    await expect(title(page)).toHaveText('Bridge');
    await expect(page.locator('[data-id="br-story"]')).toContainText('The Unanswered Bearing');
    await twoSwitch(page, 'br-story');
    await expect(title(page)).toHaveText('The Unanswered Bearing');
    await twoSwitch(page, 'sc-b');
    await expect(page.locator('.result')).toContainText('diverted away from a relay');
    await twoSwitch(page, 'story-continue');
    await expect(page.locator('main')).toContainText('names of the missing');
    await twoSwitch(page, 'story-later');
    await expect(title(page)).toHaveText('Bridge');
    // Reload: the quest resumes at stage 2.
    await page.reload();
    await twoSwitch(page, 'title-continue');
    await twoSwitch(page, 'br-story');
    await expect(page.locator('main')).toContainText('names of the missing');
    await twoSwitch(page, 'sc-b');
    await expect(page.locator('.result')).toContainText('Story complete');
    await twoSwitch(page, 'story-continue');
    await expect(title(page)).toHaveText('Bridge');
    // A pair event from Crew > Stories.
    await twoSwitch(page, 'br-crew');
    await twoSwitch(page, 'cr-stories');
    await expect(title(page)).toHaveText('Stories');
    await twoSwitch(page, 'st-pair_ivo__mara');
    await twoSwitch(page, 'sc-c1');
    await expect(page.locator('.result')).toContainText('neutral → trusting');
    await twoSwitch(page, 'story-continue');
    await twoSwitch(page, 'br-journal');
    await expect(page.locator('main')).toContainText('The Unanswered Bearing (Mara): finished. Chose: Reconstruct the route from the logs; then Keep a protected memorial.');
    await expect(page.locator('main')).toContainText('Ivo Chen and Mara Venn: trusting (+1)');
    expect(errors).toEqual([]);
  });

  test('one switch: decline asks first (Cancel first), then the story is gone', async ({ page }) => {
    await loadSave(page, sector2(), { inputMode: 'one', scanIntervalMs: 1200, firstDwellMs: 1200 });
    await oneSwitch(page, 'title-continue');
    await oneSwitch(page, 'br-story');
    await oneSwitch(page, 'story-decline');
    await expect(page.locator('[data-id="confirm-cancel"]')).toBeVisible();
    await oneSwitch(page, 'confirm-cancel');
    await expect(title(page)).toHaveText('The Unanswered Bearing');
    await oneSwitch(page, 'story-decline');
    await oneSwitch(page, 'confirm-ok');
    await expect(title(page)).toHaveText('Bridge');
    await expect(page.locator('[data-id="br-story"]')).not.toContainText('The Unanswered Bearing');
  });
});

for(const size of [{width:1757,height:720},{width:360,height:740}]){
  test('Departure Window displays scene before choices at '+size.width+' / 26px', async({page})=>{
    await page.setViewportSize(size);
    await loadSave(page,sector2(),{textSize:26,graphicsEnabled:true});
    await twoSwitch(page,'title-continue');
    await twoSwitch(page,'br-crew');
    await twoSwitch(page,'cr-stories');
    await twoSwitch(page,'st-pair_ivo__mara');
    await expect(title(page)).toHaveText('The Departure Window');
    const body=page.locator('#screen-body');
    const original=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
    const lines:string[]=[];
    for(let i=0;i<20;i++){
      expect(await body.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.height>0&&r.bottom<=innerHeight&&el.scrollHeight<=el.clientHeight+1;
      })).toBe(true);
      lines.push(await body.innerText());
      if(!await page.locator('[data-id="story-page-next"]').count()) break;
      await expect(page.locator('[data-id="sc-c1"]')).toHaveCount(0);
      await twoSwitch(page,'story-page-next');
    }
    const normalise=(value:string)=>value.replace(/\s+/g,' ').trim();
    expect(normalise(lines.join(' '))).toContain(normalise(STORIES.pair_ivo__mara.scenes.start.text));
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(original);
    await expect(page.locator('[data-id="sc-c1"]')).toBeVisible();
    await twoSwitch(page,'sc-c1');
    await expect(body).toContainText('They identify three checks');
    expect(await body.evaluate(el=>el.scrollHeight<=el.clientHeight+1)).toBe(true);
    await test.info().attach('departure-outcome',{body:await page.screenshot(),contentType:'image/png'});
  });
}
