import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import type { GameAction, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

function combatFixture(): GameState {
  let s = newGame({seed:42,difficulty:'standard'});
  const commands:GameAction[]=[
    {type:'JUMP',to:'kestrel'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},
    {type:'JUMP',to:'tamsin'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},
    {type:'JUMP',to:'narrows'},{type:'CHOOSE',choiceId:'fight'},
  ];
  for(const command of commands){
    const out=resolve(s,command);
    if(out.error)throw Error(out.error);
    s=out.state;
  }
  if(!s.combat)throw Error('Expected live combat');
  s.combat.queued=[{kind:'fire',target:'weapons'},{kind:'brace'}];
  return s;
}
async function open(page:Page,patch:Record<string,unknown>={}) {
  await seedSettings(page,{graphicsEnabled:true,...patch});
  await page.addInitScript(save=>{
    if(!sessionStorage.getItem('ds10-1-seeded')){
      localStorage.setItem('deadsignal.save.expedition.current',save);
      sessionStorage.setItem('ds10-1-seeded','1');
    }
  },wrap(combatFixture()));
  await page.goto('./');
  await twoSwitch(page,'title-continue');
}

async function assertNoScroll(page:Page) {
  const positions=await page.evaluate(()=>{
    const $=(id:string)=>document.getElementById(id);
    return {
      rootHeight:document.documentElement.scrollHeight,
      windowHeight:document.documentElement.clientHeight,
      rootWidth:document.documentElement.scrollWidth,
      windowWidth:document.documentElement.clientWidth,
      menuScroll:$('menu')?.scrollTop,
      menuHeight:$('menu')?.clientHeight,
      menuContent:$('menu')?.scrollHeight,
      bodyScroll:$('screen-body')?.scrollTop,
      sceneScroll:$('scene-zone')?.scrollTop,
      overflow: getComputedStyle($('menu')!).overflowY,
      visibleActions:[...document.querySelectorAll<HTMLElement>('#menu [data-scan]')].map(el=>{
        const e=el.getBoundingClientRect(),b=$('menu')!.getBoundingClientRect();
        return {id:el.dataset.id,within:e.left>=b.left-2&&e.right<=b.right+2&&e.top>=b.top-2&&e.bottom<=b.bottom+2};
      }),
    };
  });
  expect(positions.rootHeight).toBeLessThanOrEqual(positions.windowHeight+2);
  expect(positions.rootWidth).toBeLessThanOrEqual(positions.windowWidth+2);
  expect(positions.menuScroll).toBe(0);
  expect(positions.bodyScroll).toBe(0);
  expect(positions.overflow).toBe('hidden');
  expect(positions.visibleActions.length).toBeGreaterThan(0);
  if (!positions.visibleActions.every(a=>a.within)) {
    const geometry=await page.evaluate(()=>{
      const ids=['layout','panel','menu','scanbar'];
      return Object.fromEntries(ids.map(id=>{
        const el=document.getElementById(id)!;const r=el.getBoundingClientRect();
        return [id,{x:r.x,y:r.y,width:r.width,height:r.height,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight}];
      }));
    });
    console.log('DS10 out-of-bounds command geometry:',JSON.stringify(geometry));
  }
  expect(positions.visibleActions.every(a=>a.within),JSON.stringify(positions.visibleActions)).toBe(true);
}

for(const v of [
  {width:1440,height:900,textSize:18},
  {width:1024,height:768,textSize:18},
  {width:390,height:844,textSize:18},
  {width:360,height:740,textSize:26},
]){
  test('DS10-1 fixed pages at '+v.width+'x'+v.height+' text '+v.textSize, async({page})=>{
    await page.setViewportSize({width:v.width,height:v.height});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await open(page,{textSize:v.textSize});
    await expect(page.locator('#screen-title')).toHaveText('Combat — round 1');
    const actionsOnly=v.height<=560;
    if(actionsOnly) await expect(page.locator('#scene-zone')).toBeHidden();
    else await expect(page.locator('#scene-zone')).toBeVisible();
    await assertNoScroll(page);
    const original=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
    // The source menu keeps its original six top-level actions; the reading
    // display lives in the existing Tactics submenu.
    await twoSwitch(page,'__reader-open');
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('#reader-page-count')).toContainText('PAGE');
    await assertNoScroll(page);
    const before=await page.locator('#reader-page-count').textContent();
    await expect(page.locator('[data-id="__reader-next"]')).toHaveAttribute('data-scan');
    await twoSwitch(page,'__reader-next');
    await expect(page.locator('#reader-page-count')).not.toHaveText(before??'');
    await assertNoScroll(page);
    await twoSwitch(page,'__reader-status');
    await expect(page.locator('#screen-title')).toHaveText('Ship resources and condition');
    const fullStatus:string[]=[];
    const statusPages=Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
    expect(statusPages).toBeGreaterThan(0);
    for(let n=0;n<statusPages;n++){
      fullStatus.push(...await page.locator('#screen-body .status-details .st-l').allTextContents());
      await assertNoScroll(page);
      if(n<statusPages-1) await twoSwitch(page,'__reader-next');
    }
    expect(fullStatus).toEqual(['Hull','Shield','Oxygen','Fuel','Supplies','Scrap','Parts','Crew']);
    await twoSwitch(page,'__reader-scene');
    await expect(page.locator('#scene-zone')).toBeVisible();
    await twoSwitch(page,'__reader-close');
    if(actionsOnly) await expect(page.locator('#scene-zone')).toBeHidden();
    else await expect(page.locator('#scene-zone')).toBeVisible();
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(original);
    await twoSwitch(page,'c-commit');
    await expect(page.locator('#screen-title')).toHaveText('Combat — round 2');
    await assertNoScroll(page);
    await test.info().attach('fixed-screen-'+v.width+'-'+v.textSize,{body:await page.screenshot(),contentType:'image/png'});
    expect(errors).toEqual([]);
  });
}

test('DS10-1 page buttons operate without scrolling or touching the save',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await open(page);
  await twoSwitch(page,'__reader-open');
  const before=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
  const body=page.locator('#screen-body');
  await body.hover();
  await page.mouse.wheel(0,10000);
  await expect.poll(()=>body.evaluate(el=>el.scrollTop)).toBe(0);
  await twoSwitch(page,'__reader-next');
  expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(before);
});

test('DS10-1 confirmation dialog and all choices stay on one fixed viewport',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await open(page,{textSize:26});
  await twoSwitch(page,'c-plan');
  await twoSwitch(page,'c-clear');
  await twoSwitch(page,'__back');
  await twoSwitch(page,'c-commit');
  const modal=page.locator('.modal');
  await expect(modal).toBeVisible();
  const pos=await modal.evaluate(el=>{
    const bounds=el.getBoundingClientRect();
    return {top:bounds.top,bottom:bounds.bottom,viewport:innerHeight,scroll:el.scrollHeight,height:el.clientHeight,
      menuScroll:el.querySelector('.modal-menu')?.scrollTop};
  });
  expect(pos.top).toBeGreaterThanOrEqual(0);
  expect(pos.bottom).toBeLessThanOrEqual(pos.viewport+1);
  expect(pos.scroll).toBeLessThanOrEqual(pos.height+2);
  expect(pos.menuScroll).toBe(0);
  await twoSwitch(page,'confirm-cancel');
  await expect(modal).toHaveCount(0);
  await assertNoScroll(page);
});

test('DS10-1 rotating or zooming a live game changes fixed views without clipping controls',async({page})=>{
  await page.setViewportSize({width:1024,height:768});
  await open(page,{textSize:18});
  await expect(page.locator('#scene-zone')).toBeVisible();
  await assertNoScroll(page);
  const save=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('#layout')).toHaveAttribute('data-display','scene');
  await expect(page.locator('#scene-zone')).toBeVisible();
  await expect(page.locator('[data-id="c-commit"]')).toBeVisible();
  await assertNoScroll(page);
  await expect(page.locator('[data-id="c-attack"]')).toHaveAttribute('aria-label',/Pulse Laser/);
  await twoSwitch(page,'__reader-open');
  await twoSwitch(page,'__reader-scene');
  await expect(page.locator('#scene-zone')).toBeVisible();
  await assertNoScroll(page);
  await page.setViewportSize({width:1024,height:768});
  await expect(page.locator('#scene-zone')).toBeVisible();
  await assertNoScroll(page);
  await twoSwitch(page,'__reader-close');
  await expect(page.locator('#layout')).toHaveAttribute('data-display','scene');
  await expect(page.locator('[data-id="c-commit"]')).toBeVisible();
  await assertNoScroll(page);
  expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(save);
});

// Benny: enlarged type is a real full-screen decision interface, not
// smaller text or a hidden-scrolling command deck.
test('Benny: 360px 26px decision labels are fully readable and 64px+ by switch', async ({page})=>{
  await page.setViewportSize({width:360,height:740});
  await open(page,{textSize:26});
  await expect(page.locator('#layout')).toHaveAttribute('data-display','scene');
  await expect(page.locator('#scene-zone')).toBeVisible();
  await assertNoScroll(page);
  const labels=await page.locator('#menu .act').evaluateAll(nodes=>nodes.map(el=>{
    const b=el.getBoundingClientRect();
    const text=el.querySelector<HTMLElement>('.act-text')!;
    const label=el.querySelector<HTMLElement>('.act-label')!;
    const box=label.getBoundingClientRect();
    return {name:label.textContent,height:b.height,within:b.top>=0&&b.bottom<=innerHeight+1,
      labelFits:box.bottom<=b.bottom-3&&box.top>=b.top+3,
      textFits:text.scrollHeight<=text.clientHeight+2,
      font:parseFloat(getComputedStyle(label).fontSize)};
  }));
  expect(labels.length).toBeGreaterThan(0);
  expect(labels.every(l=>l.height>=64&&l.within&&l.labelFits&&l.textFits&&l.font>=26),JSON.stringify(labels)).toBe(true);
  await twoSwitch(page,'__reader-open');
  await twoSwitch(page,'__reader-scene');
  await expect(page.locator('#scene-zone')).toBeVisible();
  await twoSwitch(page,'__reader-close');
  await expect(page.locator('#layout')).toHaveAttribute('data-display','scene');
});
