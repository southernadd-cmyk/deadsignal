import { AAPA_DIALOGUE, AAPA_CHOICE_RESPONSES } from '../../src/content/aapaDialogue';
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { choose, startEncounter } from '../../src/engine/encounter';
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


test('STORY08 combat reader, CONTENT01 and AAPA pagination', async ({ page }) => {
  test.setTimeout(90000);
  const s = newGame({seed: 5, difficulty: 'story', mode: 'campaign'});
  const rng = new Rng(1);
  startEncounter(s, [], 'c01_051', rng);
  expect(choose(s, [], 'c3', rng)).toBeNull();
  expect(s.phase).toBe('combat');
  expect(s.encounter!.resultText).toContain('nameplate dangling');
  await loadSave(page, s);
  await twoSwitch(page, '__reader-open');
  await expect(page.locator('[data-id="__reader-repeat"]')).toBeVisible();

  const passages: string[] = [];
  for (const encounter of pack.encounters) for (const scene of encounter.scenes) {
    passages.push(scene.text);
    for (const choice of scene.choices) for (const outcome of Object.values(choice.outcomes)) {
      if (outcome) passages.push(outcome.text);
    }
  }
  expect(passages.length).toBeGreaterThanOrEqual(585);
  // Exercise every static AAPA transmission, including the specialist combat
  // and ending handoffs. Scene routing is checked independently.
  passages.push(...Object.values(AAPA_DIALOGUE).flat(),
    ...Object.values(AAPA_CHOICE_RESPONSES).map(response=>response.line));
  for (const [width,height] of [[1280,720],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(350);
    const failure = await page.evaluate(texts => {
      // Exercise the live reading station without simulating hundreds of campaign saves.
      const app = (window as unknown as {__deadsignal: {
        lastBody:string; textPage:number; textPages:number; paginateBody():void;
        announce(text:string):void; readStoryPage():void; narrateReaderPage(label:string):void;
      }}).__deadsignal;
      const original = app.announce;
      const source = app.lastBody;
      const compact = (s:string) => s.replace(/\s/g,'');
      let spoken = '';
      app.announce = value => { spoken = value; };
      try {
        for (const text of texts) {
          const p = document.createElement('p');
          p.textContent = text;
          app.lastBody = p.outerHTML;
          let collected = '';
          for (app.textPage = 0; ; app.textPage++) {
            app.paginateBody();
            const sheet = document.querySelector<HTMLElement>('#screen-body .reader-sheet')!;
            const part = sheet.innerText.trim();
            if (!part || sheet.scrollWidth > sheet.clientWidth + 1 ||
                sheet.scrollHeight > sheet.clientHeight + 1) return 'Overflow: '+text;
            spoken = '';
            app.readStoryPage();
            if (compact(spoken) !== compact(part)) return 'Replay: '+text;
            spoken = '';
            app.narrateReaderPage('Page');
            if (compact(spoken) !== compact('Page '+part)) return 'Narration: '+text;
            collected += part;
            if (app.textPage + 1 >= app.textPages) break;
          }
          if (compact(collected) !== compact(text)) return 'Missing text: '+text;
        }
        return null;
      } finally {
        app.announce = original;
        app.lastBody = source;
        app.textPage = 0;
        app.paginateBody();
      }
    }, passages);
    expect(failure, width+'x'+height).toBeNull();
  }
});
