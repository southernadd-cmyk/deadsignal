import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { wrap } from '../../src/storage/save';
import { focusedId, oneSwitch, seedSettings, twoSwitch } from './helpers';

async function inspect(page: Page, name: string) {
  const result = await page.evaluate(() => {
    const panel = document.querySelector('#panel')!.getBoundingClientRect();
    const commands = [...document.querySelectorAll<HTMLElement>('#menu [data-scan], #scanbar [data-scan]')].map(el => {
      const r = el.getBoundingClientRect();
      const label = el.querySelector('.act-label')!.getBoundingClientRect();
      return { id: el.dataset.id, inPanel: r.width > 0 && r.height > 0 &&
        r.left >= panel.left-2 && r.right <= panel.right+2 &&
        r.top >= panel.top-2 && r.bottom <= Math.min(panel.bottom,innerHeight)+2,
        labelFits: label.left >= r.left-2 && label.right <= r.right+2 &&
          label.top >= r.top-2 && label.bottom <= r.bottom+2 };
    });
    const geometry = Object.fromEntries(['layout','main','panel','menu','scanbar'].map(id=>{
      const el=document.getElementById(id)!;
      const css=getComputedStyle(el);
      return [id,{rect:el.getBoundingClientRect().toJSON(),display:css.display,position:css.position,gridArea:css.gridArea,rows:css.gridTemplateRows,areas:css.gridTemplateAreas,height:css.height,minHeight:css.minHeight,maxHeight:css.maxHeight,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight}];
    }));
    const controlRects=[...document.querySelectorAll<HTMLElement>('#menu [data-scan], #scanbar [data-scan]')].map(el=>({id:el.dataset.id,rect:el.getBoundingClientRect().toJSON()}));
    return { geometry, controlRects, layoutClass:document.querySelector('#layout')!.className, screen:document.querySelector<HTMLElement>('#layout')!.dataset, commands, rootWidth:document.documentElement.scrollWidth,
      rootHeight:document.documentElement.scrollHeight,
      viewportWidth:innerWidth, viewportHeight:innerHeight };
  });
  await test.info().attach(name,{body:await page.screenshot(),contentType:'image/png'});
  expect(result.rootWidth).toBeLessThanOrEqual(result.viewportWidth+2);
  expect(result.rootHeight).toBeLessThanOrEqual(result.viewportHeight+2);
  expect(result.commands.length).toBeGreaterThan(0);
  expect(result.commands.every(c=>c.inPanel && c.labelFits),JSON.stringify({name,...result})).toBe(true);
}

for (const v of [{width:1440,height:900,textSize:18},{width:1024,height:768,textSize:22},{width:390,height:844,textSize:18},{width:360,height:740,textSize:26}]) {
  test('DSUI08 operational screens '+v.width+' / '+v.textSize,async({page})=>{
    await page.setViewportSize({width:v.width,height:v.height});
    await seedSettings(page,{textSize:v.textSize,graphicsEnabled:true,nextKeys:['Space','KeyN'],selectKeys:['Enter','NumpadEnter','KeyS']});
    await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),wrap(newGame({seed:42,difficulty:'standard'})));
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('./');
    await twoSwitch(page,'title-continue');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','opening');
    await twoSwitch(page,'opening-skip');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','game-bridge');
    await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
    const save=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
    await expect(page.locator('.bridge-condition')).toBeVisible();
    await expect(page.locator('.bridge-story')).toBeVisible();
    await expect(page.locator('.bridge-story p')).not.toBeEmpty();
    await expect(page.locator('.bridge-condition')).toContainText('Oxygen:');
    await expect(page.locator('.bridge-condition')).toContainText('Supplies:');
    // A non-zero bounding box is insufficient: check the visible briefing
    // fits its actual content viewport, including at 360px and 26px text.
    expect(await page.locator('#screen-body').evaluate(body=>{
      const b=body.getBoundingClientRect();
      return [...body.querySelectorAll<HTMLElement>('.bridge-condition,.bridge-story,.bridge-objective,.dialogue,.alerts')]
        .filter(el=>el.getClientRects().length)
        .every(el=>{const r=el.getBoundingClientRect();return r.top>=b.top-1&&r.bottom<=b.bottom+1;});
    })).toBe(true);
    await inspect(page,'bridge');
    for(const [id,screen] of [['br-nav','game-nav'],['br-ship','game-ship'],['br-crew','game-crew'],['br-journal','game-journal']]){
      await twoSwitch(page,id);
      await expect(page.locator('#layout')).toHaveAttribute('data-screen',screen);
      if(screen==='game-nav') {
        await expect(page.locator('#layout')).toHaveClass(/navigation-theatre/);
        const map=page.locator('.navigation-brief .routemap');
        await expect(map).toBeVisible();
        const bounds=await map.boundingBox();
        expect(bounds!.width).toBeGreaterThan(v.width*.75);
        expect(bounds!.height).toBeGreaterThan(75);
        await expect(map.locator('.here')).toHaveCount(1);
        await expect(map.locator('.route-focused')).toHaveCount(1);
        if(v.width >= 1101){
          // The early two-location chart previously scaled its SVG text until
          // the two names overlapped. Keep the decorative chart legible.
          const labels = await map.locator('g[data-route-node] text').evaluateAll(nodes => nodes.map(n=>n.getBoundingClientRect().toJSON()));
          expect(labels).toHaveLength(2);
          expect(labels[0].right <= labels[1].left || labels[1].right <= labels[0].left ||
            labels[0].bottom <= labels[1].top || labels[1].bottom <= labels[0].top).toBe(true);
        }
      }
      if(screen==='game-ship') {
        await expect(page.locator('#layout')).toHaveClass(/engineering-theatre/);
        await expect(page.locator('.engineering-cutaway .cutaway')).toBeVisible();
        await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
        await expect(page.locator('.station-brief')).toContainText('Reactor:');
        await expect(page.locator('.engineering-cutaway [data-system]')).not.toHaveCount(0);
        const ship=await page.locator('.engineering-cutaway .cutaway').boundingBox();
        expect(ship!.width).toBeGreaterThan(64);
        expect(ship!.height).toBeGreaterThan(32);
        await twoSwitch(page,'ship-power');
        await expect(page.locator('.engineering-cutaway .engineering-focused')).toHaveCount(1);
        await expect(page.locator('.engineering-selection')).toContainText('Integrity');
        await inspect(page,'engineering-power');
        await twoSwitch(page,'__back');
      }
      if(screen==='game-crew') {
        await expect(page.locator('#layout')).toHaveClass(/crew-theatre/);
        await expect(page.locator('.crew-feature .portrait')).toBeVisible();
        await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
        const portrait = page.locator('.crew-feature .portrait');
        const geometry=await portrait.evaluate(e=>({portrait:e.getBoundingClientRect().toJSON(),stage:document.querySelector('.crew-feature')!.getBoundingClientRect().toJSON()}));
        expect(geometry.portrait.width).toBeGreaterThan(geometry.stage.width*.34);
        expect(geometry.portrait.height).toBeGreaterThan(64);
        expect(geometry.portrait.bottom).toBeLessThanOrEqual(geometry.stage.bottom+2);
      }
      if(screen==='game-journal') {
        await expect(page.locator('#layout')).toHaveClass(/journal-theatre/);
        await expect(page.locator('.journal-feature')).toBeVisible();
        await expect(page.locator('.journal-feature')).toContainText('Latest recorded event');
        await expect(page.locator('.journal-objective')).toBeVisible();
        await expect(page.locator('[data-id="__reader-open"]')).toContainText('Read full journal');
        await expect(page.locator('.journal-reading-hint')).toBeVisible();
        await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
      }
      await inspect(page,screen);
      await twoSwitch(page,'__reader-open');
      await expect(page.locator('.reader-sheet')).toBeVisible();
      expect(await page.locator('.reader-sheet').evaluate(el=>el.scrollHeight<=el.clientHeight+2)).toBe(true);
      await inspect(page,screen+'-reader');
      if(screen==='game-journal') {
        const total=Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
        expect(total).toBeGreaterThan(0);
        if(total>1){
          await twoSwitch(page,'__reader-next');
          await expect(page.locator('.reader-sheet')).toHaveAttribute('aria-label',`Page 2 of ${total}`);
          expect(await page.locator('.reader-sheet').evaluate(el=>el.scrollHeight<=el.clientHeight+2)).toBe(true);
          await twoSwitch(page,'__reader-previous');
          await expect(page.locator('.reader-sheet')).toHaveAttribute('aria-label',`Page 1 of ${total}`);
        }
      }
      await twoSwitch(page,'__reader-close');
      await twoSwitch(page,'back-main');
    }
    await twoSwitch(page,'br-pause');
    await twoSwitch(page,'pa-settings');
    await expect(page.locator('.settings-key-summary')).toHaveText('Next switch moves · Select switch chooses');
    await expect(page.locator('.mode-line')).toHaveText('Two switches: Next switch moves, Select switch chooses.');
    await expect(page.locator('[data-id="__reader-open"]')).toContainText('Read all settings');
    await inspect(page,'settings');
    await twoSwitch(page,'set-g-controls');
    await twoSwitch(page,'set-test');
    await expect(page.locator('#screen-body')).toContainText('Two-switch mode: Space or N = Next, Enter or Keypad Enter or S = Select.');
    await expect(page.locator('[data-test="accepted"]')).toBeVisible();
    await expect(page.locator('[data-test="last"]')).toBeVisible();
    await twoSwitch(page,'test-a');
    await expect(page.locator('.switch-test-results')).toContainText('1 times');
    // Custom mappings are still functional and visible in calibration, not normal help.
    for(let i=0;i<10 && await focusedId(page)!=='test-b';i++) await page.keyboard.press('n');
    expect(await focusedId(page)).toBe('test-b');
    await page.keyboard.press('s');
    await expect(page.locator('.switch-test-results dt').filter({hasText:'Target B selected'}).locator('xpath=following-sibling::dd[1]')).toHaveText('1 times');
    await inspect(page,'switch-test');
    await twoSwitch(page,'test-back');
    await twoSwitch(page,'set-back');
    await twoSwitch(page,'pa-resume');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','game-bridge');
    await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(save);
    expect(errors).toEqual([]);
  });
}

for (const v of [{width:1440,height:900,textSize:18},{width:1024,height:768,textSize:22},{width:390,height:844,textSize:18},{width:360,height:740,textSize:26}]) {
  test('Onboarding and tutorial guidance '+v.width, async ({page}) => {
    await page.setViewportSize({width:v.width,height:v.height});
    await seedSettings(page,{firstLaunchDone:false,textSize:v.textSize,hints:false,speechEnabled:false});
    await page.goto('./');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','setup');
    await twoSwitch(page,'setup-two');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','title');
    await twoSwitch(page,'title-tutorial');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','practice');
    await twoSwitch(page,'prac-a');
    await twoSwitch(page,'prac-ready');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','game-bridge');
    await expect(page.locator('#layout')).toHaveClass(/bridge-theatre/);
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBeNull();
    await page.reload();
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','title');
  });
}


for (const v of [{width:390,height:844,textSize:18},{width:360,height:740,textSize:26},{width:768,height:1024,textSize:26},{width:836,height:340,textSize:18}]) {
  test('Screens before play keep every choice on screen '+v.width, async ({page}) => {
    await page.setViewportSize({width:v.width,height:v.height});
    await seedSettings(page,{textSize:v.textSize,speechEnabled:false});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('./');
    await twoSwitch(page,'title-new');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','launch');
    await inspect(page,'launch-'+v.width);
    await twoSwitch(page,'__reader-open');
    await expect(page.locator('#layout')).toHaveAttribute('data-reader','true');
    await inspect(page,'launch-reader-'+v.width);
    expect(errors).toEqual([]);
  });
  test('One switch: the scan bar fits, paused too '+v.width, async ({page}) => {
    await page.setViewportSize({width:v.width,height:v.height});
    await seedSettings(page,{textSize:v.textSize,speechEnabled:false,inputMode:'one'});
    await page.goto('./');
    await oneSwitch(page,'title-new');
    await expect(page.locator('#layout')).toHaveAttribute('data-screen','launch');
    await inspect(page,'launch-one-'+v.width);
    await page.locator('#scanbar .act').filter({hasText:'Pause scanning'}).click();
    await expect(page.locator('.scan-paused')).toBeVisible();
    await inspect(page,'launch-paused-'+v.width);
  });
}

test('WCAG V02 320px settings and pause retain two-switch access',async({page})=>{
  await page.setViewportSize({width:1280,height:720});
  await seedSettings(page,{textSize:22,graphicsEnabled:false});
  await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),wrap(newGame({seed:42,difficulty:'standard'})));
  await page.goto('./');
  await twoSwitch(page,'title-continue');await twoSwitch(page,'opening-skip');
  await twoSwitch(page,'br-pause');
  await page.setViewportSize({width:320,height:670});
  await inspect(page,'wcag-pause-two-switch-narrow');
  await twoSwitch(page,'pa-settings');await inspect(page,'wcag-settings-two-switch-narrow');
  await twoSwitch(page,'set-g-display');await inspect(page,'wcag-display-two-switch-narrow');
  await twoSwitch(page,'__back');await twoSwitch(page,'__reader-open');
  await expect(page.locator('.reader-sheet')).toBeVisible();
  await twoSwitch(page,'__reader-close');await twoSwitch(page,'set-back');
  await twoSwitch(page,'pa-quit');await expect(page.locator('#app')).toHaveAttribute('data-screen','title');
  expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).not.toBeNull();
});
