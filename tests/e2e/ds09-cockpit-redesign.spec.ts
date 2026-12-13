/** DS09-8: UI is a readable game cockpit at all target sizes, with original
 * semantic controls, keyboard-emulated switch scanning and no overlapping zones.
 * Screenshots are attached to the Playwright HTML report for visual inspection.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import type { GameAction, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

function battle(): GameState {
  let s=newGame({seed:42,difficulty:'standard'});
  const actions:GameAction[]=[
    {type:'JUMP',to:'kestrel'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},
    {type:'JUMP',to:'tamsin'},{type:'CHOOSE',choiceId:'leave'},{type:'LEAVE'},
    {type:'JUMP',to:'narrows'},{type:'CHOOSE',choiceId:'fight'},
  ];
  for(const a of actions){
    const out=resolve(s,a);
    if(out.error)throw Error(out.error);
    s=out.state;
  }
  if(!s.combat)throw Error('No combat');
  s.combat.queued=[{kind:'fire',target:'weapons'},{kind:'brace'}];
  return s;
}
async function open(page:Page,patch:Record<string,unknown>={}){
  await seedSettings(page,{graphicsEnabled:true,...patch});
  await page.addInitScript(raw=>{
    if(!sessionStorage.getItem('ds09-8-seeded')){
      localStorage.setItem('deadsignal.save.expedition.current',raw);
      sessionStorage.setItem('ds09-8-seeded','1');
    }
  },wrap(battle()));
  await page.goto('./');
  await twoSwitch(page,'title-continue');
}
const rect=async(page:Page,selector:string)=>page.locator(selector).boundingBox();
function separated(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number}){
  return a.x+a.width<=b.x+1||b.x+b.width<=a.x+1||
         a.y+a.height<=b.y+1||b.y+b.height<=a.y+1;
}

/** Report actual overflowing elements if a responsive regression appears in CI. */
async function assertNoHorizontalOverflow(page:Page):Promise<void>{
  const finding=await page.evaluate(()=>{
    const viewport=document.documentElement.clientWidth;
    const scrollWidth=document.documentElement.scrollWidth;
    const offenders=[...document.querySelectorAll<HTMLElement>('*')]
      .filter(el=>{if(getComputedStyle(el).display==='none')return false;
        const b=el.getBoundingClientRect();
        return b.width>0&&(b.right>viewport+2||b.left< -2);
      })
      .slice(0,16)
      .map(el=>{const b=el.getBoundingClientRect();
        return {tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className.slice(0,80):'',
          x:Math.round(b.x),right:Math.round(b.right),width:Math.round(b.width),scroll:el.scrollWidth};
      });
    return {viewport,scrollWidth,offenders};
  });
  if(finding.scrollWidth>finding.viewport+2)console.log('DS09-8 mobile overflow offenders: '+JSON.stringify(finding));
  expect(finding.scrollWidth).toBeLessThanOrEqual(finding.viewport+2);
}

for(const size of [
  {width:1440,height:900,font:18},
  {width:1024,height:768,font:18},
  {width:390,height:844,font:18},
  {width:360,height:740,font:26},
]){
  test(`DS09-8 ${size.width}px / text ${size.font}: theatre, log and command deck never overlap`,async({page})=>{
    await page.setViewportSize({width:size.width,height:size.height});
    const errs:string[]=[];
    page.on('pageerror',e=>errs.push(e.message));
    await open(page,{textSize:size.font});
    const layout=page.locator('#layout');
    await expect(layout).toHaveClass(/has-3d/);
    await expect(page.locator('#menu')).toBeVisible();
    await expect(layout).toHaveClass(/combat-theatre/);
    await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
    await expect(page.locator('#menu-title')).toHaveText('Tactical orders');
    const summary=page.locator('.combat-essentials');
    await expect(summary).toBeVisible();
    await expect(summary).toContainText('CP: 0 left');
    await expect(summary).toContainText('Enemy:');
    expect(await summary.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#menu')!.getBoundingClientRect().top+1)).toBe(true);
    const compact=size.width<=1150||size.height<=590;
    const actionsOnly=size.height<=560;
    const panel=(await rect(page,'#panel'))!;
    if(actionsOnly){
      // All six large game actions have a dedicated screen on phones; the
      // real scene and report are still accessible with the switch reader.
      await expect(page.locator('#scene-zone')).toBeHidden();
      await expect(page.locator('#screen-body')).toBeHidden();
      await twoSwitch(page,'__reader-open');
      await expect(page.locator('#screen-body')).toBeVisible();
      await twoSwitch(page,'__reader-scene');
      await expect(page.locator('#scene-zone')).toBeVisible();
      const scene=(await rect(page,'#scene-zone'))!;
      expect(scene.width).toBeGreaterThan(220);
      expect(scene.height).toBeGreaterThan(80);
      // The panel occupies the whole screen in action mode, then moves below
      // the scene when the reader opens. Measure its actual current rectangle.
      const viewingPanel=(await rect(page,'#panel'))!;
      expect(separated(scene,viewingPanel)).toBe(true);
      await twoSwitch(page,'__reader-close');
      await expect(page.locator('#scene-zone')).toBeHidden();
    }else if(compact){
      await expect(page.locator('#scene-zone')).toBeVisible();
      const scene=(await rect(page,'#scene-zone'))!;
      expect(scene.width).toBeGreaterThan(220);
      expect(scene.height).toBeGreaterThan(80);
      expect(separated(scene,panel)).toBe(true);
      await twoSwitch(page,'__reader-open');
      await expect(page.locator('#screen-body')).toBeVisible();
      await expect(page.locator('#scene-zone')).toBeHidden();
      const main=(await rect(page,'#main'))!;
      const readerPanel=(await rect(page,'#panel'))!;
      if (!separated(main,readerPanel)) console.log('DS09 main/panel overlap',JSON.stringify({viewport:size,main,panel}));
      expect(separated(main,readerPanel)).toBe(true);
      await twoSwitch(page,'__reader-close');
      await expect(page.locator('#scene-zone')).toBeVisible();
    }else{
      await expect(page.locator('#scene-zone')).toBeVisible();
      await expect(page.locator('#screen-body')).toBeVisible();
      const scene=(await rect(page,'#scene-zone'))!;
      const main=(await rect(page,'#main'))!;
      expect(scene.width).toBeGreaterThan(220);
      expect(scene.height).toBeGreaterThan(80);
      expect(separated(scene,main)).toBe(true);
      expect(separated(scene,panel)).toBe(true);
      expect(separated(main,panel)).toBe(true);
    }
    await assertNoHorizontalOverflow(page);

    const command=page.locator('#menu .act').first();
    const commandBox=await command.boundingBox();
    expect(commandBox!.height).toBeGreaterThanOrEqual(44);
    await test.info().attach(`redesign-before-combat-${size.width}-${size.font}`,{
      body:await page.screenshot({fullPage:true}),contentType:'image/png',
    });

    // Switch functionality remains the only way to advance the real game here.
    await twoSwitch(page,'c-commit');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(summary).toContainText('CP: 2 left');
    if(actionsOnly){
      await expect(page.locator('#combat-hud')).toBeHidden();
      await twoSwitch(page,'__reader-open');
      await twoSwitch(page,'__reader-scene');
    }
    await expect(page.locator('#combat-hud')).toBeVisible();
    await expect(page.locator('#scene-heading')).toContainText('REPLAY');
    if(size.width===360 && size.font===26){
      await expect(page.locator('#scene-dialogue')).toBeHidden();
    }
    const overlay=(await rect(page,'.scene-overlay'))!;
    const combat=(await rect(page,'#combat-hud'))!;
    expect(separated(overlay,combat)).toBe(true);
    const camera=(await rect(page,'#scene-canvas'))!;
    expect(separated(camera,overlay)).toBe(true);
    expect(separated(camera,combat)).toBe(true);
    const caption=page.locator('#scene-dialogue');
    if(await caption.isVisible()){
      const captionBox=(await caption.boundingBox())!;
      expect(separated(camera,captionBox)).toBe(true);
      expect(await caption.evaluate(el=>el.scrollHeight<=el.clientHeight+2)).toBe(true);
    }

    if(actionsOnly){
      await twoSwitch(page,'__reader-close');
      await expect(page.locator('#combat-hud')).toBeHidden();
    }
    await assertNoHorizontalOverflow(page);
    await test.info().attach(`redesign-combat-${size.width}-${size.font}`,{
      body:await page.screenshot({fullPage:true}),contentType:'image/png',
    });
    const saved=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
    await twoSwitch(page,'c-plan');
    await twoSwitch(page,'c-replay');
    await expect(page.locator('#combat-hud')).toBeHidden();
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saved);
    expect(errs).toEqual([]);
  });
}

test('DS09-8 graphics off keeps an unclipped, complete text UI with the same buttons',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await open(page,{graphicsEnabled:false,textSize:26});
  await expect(page.locator('#scene-zone')).toBeHidden();
  await expect(page.locator('#screen-title')).toHaveText('Combat — round 1');
  await expect(page.locator('#menu [data-id="c-commit"]')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await twoSwitch(page,'c-commit');
  await expect(page.locator('h1')).toHaveText('Combat — round 2');
  await expect(page.locator('#scene-zone')).toBeHidden();
});

test('DS09-8 high contrast keeps strong scanner focus and action labels',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await open(page,{highContrast:true,textSize:26});
  // Read the *real* scanner's active command, not a synthetic extra focused key.
  // At this point the scanner selects Commit and the interface must show a
  // yellow-on-black / black-on-yellow high-contrast contrast pair.
  const action=page.locator('#menu .act.is-scan-focus').first();
  await expect(action).toBeVisible();
  const css=await action.evaluate(el=>{
    const st=getComputedStyle(el);
    return {outline:st.outlineStyle,width:st.outlineWidth,
      text:getComputedStyle(el.querySelector('.act-label')!).color,
      background:st.backgroundColor,
      backgroundImage:st.backgroundImage};
  });
  expect(css.outline).not.toBe('none');
  expect(parseFloat(css.width)).toBeGreaterThanOrEqual(3);
  expect(css.text).not.toBe(css.background);
  expect(css.background).not.toBe('rgb(0, 0, 0)');
  await twoSwitch(page,'c-plan');
  await expect(page.locator('#menu [data-id="c-replay"]')).toBeVisible();
});

/** DS09-9: genuinely legible text-first telemetry; icons are absent from markup.
 * Check normal and enlarged accessibility text sizes in real Chromium screens.
 */
for(const size of [
  {width:1440,height:900,font:18},
  {width:1024,height:768,font:18},
  {width:390,height:844,font:18},
  {width:360,height:740,font:26},
]){
  test('DS09-9 top telemetry '+size.width+'px at '+size.font+'px text is readable, icon-free and scroll-safe',async({page})=>{
    await page.setViewportSize({width:size.width,height:size.height});
    await open(page,{textSize:size.font});
    await expect(page.locator('.combat-masthead b')).toHaveText('WAYFARER');
    await expect(page.locator('.brand-symbol,.console-stamp')).toHaveCount(0);
    await expect(page.locator('#status img,#status .ico')).toHaveCount(0);
    await expect(page.locator('#status .vitals .st-l')).toHaveText(['Hull','Shield','Oxygen']);
    await expect(page.locator('#status .counters .st-l')).toHaveText(['Fuel','Supplies','Scrap','Parts','Crew']);
    await expect(page.locator('#status .vitals strong')).toHaveText([0,1,2].map(()=>new RegExp('^[0-9]+/[0-9]+$')));
    await expect(page.locator('#status .counters strong')).toHaveText([0,1,2,3].map(()=>new RegExp('^[0-9]+$')).concat([new RegExp('^[0-9]+/[0-9]+$')]));
    // At phone sizes, 8 large status values live on a dedicated fixed reader page.
    await twoSwitch(page,'__reader-open');
    await twoSwitch(page,'__reader-status');
    const telemetry=page.locator('#screen-body .status-details');
    const sizes: {labelSize:number;numberSize:number;labelVisible:boolean;numberVisible:boolean;numberWithin:boolean}[]=[];
    const pages=Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
    for(let pageNo=0;pageNo<pages;pageNo++){
      sizes.push(...await telemetry.locator('.gauge,.counter').evaluateAll(elements=>elements.map(el=>{
        const label=el.querySelector<HTMLElement>('.st-l')!;
        const number=el.querySelector<HTMLElement>('strong')!;
        const outer=el.getBoundingClientRect();
        const labelBox=label.getBoundingClientRect();
        const numberBox=number.getBoundingClientRect();
        return {
          labelSize:parseFloat(getComputedStyle(label).fontSize),
          numberSize:parseFloat(getComputedStyle(number).fontSize),
          labelVisible:labelBox.width>0 && labelBox.height>0,
          numberVisible:numberBox.width>0 && numberBox.height>0,
          numberWithin:numberBox.left>=outer.left-1 && numberBox.right<=outer.right+1,
        };
      })));
      if(pageNo<pages-1)await twoSwitch(page,'__reader-next');
    }
    expect(sizes).toHaveLength(8);
    expect(sizes.every(s=>s.labelSize>=size.font*.92)).toBe(true);
    expect(sizes.every(s=>s.numberSize>=size.font*1.3)).toBe(true);
    if (!sizes.every(s=>s.labelVisible&&s.numberVisible&&s.numberWithin))
      console.log('DS09 telemetry visibility',JSON.stringify({viewport:size,values:sizes}));
    expect(sizes.every(s=>s.labelVisible&&s.numberVisible&&s.numberWithin)).toBe(true);
    await assertNoHorizontalOverflow(page);
    await test.info().attach('legible-telemetry-'+size.width+'-'+size.font,{
      body:await page.screenshot({fullPage:true}),contentType:'image/png',
    });
    await twoSwitch(page,'__reader-close');
    await twoSwitch(page,'c-commit');
    await expect(page.locator('#screen-title')).toHaveText('Combat — round 2');
    await assertNoHorizontalOverflow(page);
  });
}

test('DS09-9 high-contrast telemetry retains readable labels and values',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await open(page,{highContrast:true,textSize:26});
  await twoSwitch(page,'__reader-open');
  await twoSwitch(page,'__reader-status');
  const colors=await page.locator('#screen-body .status-details .gauge').first().evaluate(el=>{
    const label=el.querySelector<HTMLElement>('.st-l')!;
    const number=el.querySelector<HTMLElement>('strong')!;
    return {label:getComputedStyle(label).color,number:getComputedStyle(number).color,
      background:getComputedStyle(el).backgroundColor};
  });
  expect(colors.label).toBe('rgb(255, 255, 255)');
  expect(colors.number).toBe('rgb(255, 255, 255)');
  expect(colors.background).toBe('rgb(0, 0, 0)');
  await assertNoHorizontalOverflow(page);
});
