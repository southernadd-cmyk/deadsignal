import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

const key = (slot: 'expedition' | 'tutorial') => 'deadsignal.save.' + slot + '.current';
const save = (page: Page, slot: 'expedition' | 'tutorial') =>
  page.evaluate(k => JSON.parse(localStorage.getItem(k)!).state, key(slot));

async function jump(page: Page, destination: string) {
  await twoSwitch(page, 'br-nav');
  await twoSwitch(page, 'nav-' + destination);
  await twoSwitch(page, 'confirm-ok');
}

test('tutorial save and return tells the player how to resume the right voyage', async ({page}) => {
  await seedSettings(page, {speechEnabled:false});
  await page.goto('./');
  await twoSwitch(page,'title-new');
  await twoSwitch(page,'launch-mode');
  await twoSwitch(page,'launch-m-slice');
  await twoSwitch(page,'launch-start');
  await twoSwitch(page,'opening-skip');
  await jump(page,'kestrel');
  await twoSwitch(page,'ch-sweep');
  await twoSwitch(page,'ch-pull');
  const expedition = await save(page,'expedition');
  await twoSwitch(page,'enc-more');
  await twoSwitch(page,'enc-pause');
  await twoSwitch(page,'pa-quit');

  await twoSwitch(page,'title-tutorial');
  await expect(page.locator('[data-id=prac-ready]')).toContainText('separate from your expedition');
  await twoSwitch(page,'prac-ready');
  await jump(page,'kestrel');
  await twoSwitch(page,'ch-sweep');
  await twoSwitch(page,'ch-pull');
  await twoSwitch(page,'enc-continue');
  await jump(page,'tamsin');
  await twoSwitch(page,'ch-rescue');
  await twoSwitch(page,'enc-continue');
  const tutorial = await save(page,'tutorial');
  expect(tutorial.stats.jumps).toBe(2);
  expect(tutorial.inventory.fuel).toBe(10);
  expect(tutorial.inventory.supplies).toBe(9);
  expect(await save(page,'expedition')).toEqual(expedition);
  await twoSwitch(page,'br-pause');
  await expect(page.locator('[data-id=pa-quit]')).toContainText('Resume tutorial');
  await twoSwitch(page,'pa-quit');
  await expect(page.locator('#live')).toContainText('Tutorial saved.');
  await expect(page.locator('.expedition-summary')).toContainText('Wreck of the Kestrel');
  await expect(page.locator('.expedition-summary')).toContainText('Saved tutorial: Distress beacon · 2 jumps');
  await expect(page.locator('[data-id=title-tutorial] .act-label')).toHaveText('Resume tutorial');
  // The two menu entries still load their original independent versions.
  await twoSwitch(page,'title-continue');
  await expect(page.locator('#screen-title')).toHaveText('Wreck of the Kestrel');
  expect(await save(page,'expedition')).toEqual(expedition);
  await twoSwitch(page,'enc-more');
  await twoSwitch(page,'enc-pause');
  await twoSwitch(page,'pa-quit');
  await twoSwitch(page,'title-tutorial');
  await twoSwitch(page,'tut-resume');
  await expect(page.locator('#screen-title')).toHaveText('Bridge');
  expect(await save(page,'tutorial')).toEqual(tutorial);
  expect(await save(page,'expedition')).toEqual(expedition);
});

for(const viewport of [{width:1280,height:667},{width:360,height:740}]) {
  test('status report begins with live hazard and never splits meters at '+viewport.width, async ({page}) => {
    await page.setViewportSize(viewport);
    await seedSettings(page, {speechEnabled:false,textSize:viewport.width===360?26:18});
    const state = newGame({seed:72,difficulty:'standard'});
    state.narrative.push('opening');
    state.ship.fires.push('life_support');
    state.ship.systems.life_support.integrity = 2;
    const raw = wrap(state);
    await page.addInitScript(value=>localStorage.setItem('deadsignal.save.expedition.current',value),raw);
    await page.goto('./');
    await twoSwitch(page,'title-continue');
    await twoSwitch(page,'__reader-open');
    const ids = async()=>page.locator('#menu [data-id]').evaluateAll(nodes=>nodes.map(n=>(n as HTMLElement).dataset.id));
    const readerIds = await ids();
    await twoSwitch(page,'__reader-status');
    const body=page.locator('#screen-body');
    const sheet=body.locator('.reader-sheet');
    await expect(sheet).toContainText('Fire in Life support');
    await expect(sheet).toContainText('Fires and breaches');
    await expect(page.locator('#live')).toContainText('Fire in Life support');
    const count=Number(await body.getAttribute('data-total-pages'));
    expect(count).toBeLessThanOrEqual(viewport.width===360?9:4);
    const names:string[]=[];
    for(let n=0;n<count;n++){
      const {names:rows,paired,within}=await sheet.evaluate(el=>({
        names:Array.from(el.querySelectorAll('.st-l')).map(x=>x.textContent!),
        paired:Array.from(el.querySelectorAll('.gauge,.counter')).every(x=>x.querySelector('.st-l')?.textContent&&x.querySelector('strong')?.textContent),
        within:el.scrollHeight<=el.clientHeight+2&&el.scrollWidth<=el.clientWidth+2,
      }));
      expect(paired).toBe(true);expect(within).toBe(true);names.push(...rows);
      if(n<count-1) await twoSwitch(page,'__reader-next');
    }
    expect(names).toEqual(['Hull','Shield','Oxygen','Fuel','Supplies','Scrap','Parts','Crew']);
    await twoSwitch(page,'__reader-repeat');
    await expect(page.locator('#live')).toContainText('Crew');
    expect(await ids()).toEqual(readerIds);
    await twoSwitch(page,'__reader-scene');
    expect(await ids()).toEqual(readerIds);
    await expect(page.locator('#reader-page-count')).toHaveText('');
    await twoSwitch(page,'__reader-repeat');
    expect(await ids()).toEqual(readerIds);
    await expect(page.locator('#screen-title')).toHaveText('Bridge');
    await twoSwitch(page,'__reader-close');
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(raw);
  });
}
