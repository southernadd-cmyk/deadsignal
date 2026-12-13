import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import type { GameAction, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

const LAST_LINE = 'FINAL-ARCHIVE-MESSAGE-REACHED';
function longCombat(): GameState {
  let s = newGame({ seed: 42, difficulty: 'standard' });
  const actions:GameAction[]=[
    {type:'JUMP',to:'kestrel'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},
    {type:'JUMP',to:'tamsin'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},
    {type:'JUMP',to:'narrows'},{type:'CHOOSE',choiceId:'fight'},
  ];
  for (const action of actions) {
    const result = resolve(s, action);
    if (result.error) throw Error(result.error);
    s = result.state;
  }
  if (!s.combat) throw Error('Expected battle for pagination test');
  s.combat.lastReport = [
    'FIRST-ARCHIVE-MESSAGE-REACHED',
    ...Array.from({length:42},(_,i)=>'Mission archive entry '+(i+1)+'. This text is deliberately long to require a separate content page on a narrow display. Every entry must remain readable and reachable.'),
    LAST_LINE,
  ];
  s.combat.queued = [{kind:'fire',target:'weapons'},{kind:'brace'}];
  return s;
}
async function load(page:Page,patch:Record<string,unknown>={}) {
  await seedSettings(page,{graphicsEnabled:true,...patch});
  await page.addInitScript(text=>{
    if(!sessionStorage.getItem('ds10-2-loaded')){
      localStorage.setItem('deadsignal.save.expedition.current', text);
      sessionStorage.setItem('ds10-2-loaded','1');
    }
  },wrap(longCombat()));
  await page.goto('./');
  await twoSwitch(page,'title-continue');
}
async function collectReaderPages(page:Page) {
  const count = Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
  expect(count).toBeGreaterThan(1);
  expect(count).toBeLessThan(100);
  const strings:string[]=[];
  for(let n=0;n<count;n++) {
    const sheet=page.locator('#screen-body .reader-sheet');
    await expect(sheet).toHaveCount(1);
    const text=(await sheet.innerText()).trim();
    await expect(sheet).toHaveAttribute('aria-label',`Page ${n+1} of ${count}`);
    await expect(page.locator('#screen-body')).toHaveAttribute('data-current-page',String(n+1));
    strings.push(text);
    expect(await page.locator('#screen-body').evaluate(el=>[el.scrollLeft,el.scrollTop])).toEqual([0,0]);
    const layout=await sheet.boundingBox(),frame=await page.locator('#screen-body').boundingBox();
    expect(layout!.height).toBeLessThanOrEqual(frame!.height+2);
    expect(layout!.width).toBeLessThanOrEqual(frame!.width+2);
    expect(await sheet.evaluate(el=>el.scrollHeight<=el.clientHeight+2)).toBe(true);
    if(n<count-1)await twoSwitch(page,'__reader-next');
  }
  const endState = await page.locator('#screen-body').evaluate(el => ({
    current: el.dataset.currentPage, total: el.dataset.totalPages,
    next: document.querySelector('[data-id="__reader-next"]')?.outerHTML.slice(0,300)
  }));
  console.log('DS10 reader pagination end-state',JSON.stringify({initialCount:count,...endState}));
  await expect(page.locator('[data-id="__reader-next"]')).toHaveAttribute('aria-disabled','true');
  return strings;
}

for(const v of [
  {width:1440,height:900,size:18},
  {width:1024,height:768,size:18},
  {width:390,height:844,size:18},
  {width:360,height:740,size:26},
]) {
  test('DS10-2 entire long report is available as real pages at '+v.width+'px / '+v.size+'px',async({page})=>{
    await page.setViewportSize({width:v.width,height:v.height});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await load(page,{textSize:v.size});
    await expect(page.locator('#scene-zone')).toBeVisible();
    await expect(page.locator('[data-id="c-commit"]')).toBeVisible();
    const save = await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
    await twoSwitch(page,'__reader-open');
    const pages=await collectReaderPages(page);
    const all=pages.join(' ');
    expect(all).toContain('FIRST-ARCHIVE-MESSAGE-REACHED');
    expect(all).toContain(LAST_LINE);
    for(let i=1;i<=42;i++)expect(all).toContain('Mission archive entry '+i+'.');
    // Identical prose can legitimately occupy different pages in this repeated
    // fixture. Assert sequential page identity above, and every numbered entry
    // exactly once and in order here, rather than requiring unique prose.
    const entries = [...all.matchAll(/Mission archive entry (\d+)\./g)].map(m=>Number(m[1]));
    expect(entries).toEqual(Array.from({length:42},(_,i)=>i+1));
    await test.info().attach('real-page-'+v.width+'-'+v.size,{
      body:await page.screenshot(),contentType:'image/png',
    });
    await twoSwitch(page,'__reader-close');
    await expect(page.locator('#scene-zone')).toBeVisible();
    await expect(page.locator('[data-id="c-commit"]')).toBeVisible();
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(save);
    expect(errors).toEqual([]);
  });
}

test('DS10-2 every ship resource appears on a reachable status page at 26px text',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await load(page,{textSize:26});
  await twoSwitch(page,'__reader-open');
  await twoSwitch(page,'__reader-status');
  const total=Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
  expect(total).toBeGreaterThan(1);
  await expect(page.locator('[data-id="__reader-next"] .act-label')).toHaveText(`Next page (2/${total})`);
  const first=await page.locator('.reader-sheet').innerText();
  await twoSwitch(page,'__reader-next');
  await expect(page.locator('#screen-body')).toHaveAttribute('data-current-page','2');
  await expect(page.locator('#screen-body')).toHaveAttribute('data-total-pages',String(total));
  await twoSwitch(page,'__reader-previous');
  await expect(page.locator('#screen-body')).toHaveAttribute('data-current-page','1');
  expect(await page.locator('.reader-sheet').innerText()).toBe(first);

  const pages=await collectReaderPages(page);
  const text=pages.join(' ').toUpperCase();
  for(const label of ['HULL','SHIELD','OXYGEN','FUEL','SUPPLIES','SCRAP','PARTS','CREW']){
    expect(text).toContain(label);
  }
  await twoSwitch(page,'__reader-close');
  await expect(page.locator('[data-id="c-commit"]')).toBeVisible();
});
