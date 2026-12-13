import {expect,test} from '@playwright/test';
import {seedSettings,twoSwitch} from './helpers';
for(const v of [{width:1757,height:782,textSize:22},{width:1440,height:900,textSize:18},{width:1024,height:768,textSize:26},{width:360,height:740,textSize:26}]){
 test('title artwork and accessible introduction '+v.width,async({page})=>{
  await page.setViewportSize({width:v.width,height:v.height});
  await seedSettings(page,{textSize:v.textSize});
  await page.goto('./');
  await expect(page.locator('#layout')).toHaveClass(/title-theatre/);
  await expect(page.locator('.topbar,.panel,.vs-head')).toHaveCount(0);
  await expect(page.locator('.title-logo')).toBeVisible();
  await expect.poll(()=>page.locator('.title-logo').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
  const geometry=await page.locator('#screen-body').evaluate(body=>{
    const frame=body.getBoundingClientRect();
    const nodes=[...body.querySelectorAll('.title-logo,p')].filter(e=>e.getClientRects().length);
    return nodes.map(e=>{const b=e.getBoundingClientRect();return {name:e.className||e.textContent?.slice(0,30),fits:b.top>=frame.top-1&&b.bottom<=frame.bottom+1&&b.left>=frame.left-1&&b.right<=frame.right+1};});
  });
  expect(geometry.every(x=>x.fits),JSON.stringify(geometry)).toBe(true);
  await expect(page.locator('.tagline')).toBeVisible();
  await expect(page.locator('#screen-body>p:not(.tagline)').first()).toBeHidden();
  const composition = await page.evaluate(()=>{
    const rect=(s:string)=>document.querySelector(s)!.getBoundingClientRect();
    return {logo:rect('.title-logo'),tagline:rect('.tagline'),menu:rect('#menu'),stage:rect('.title-visual'),width:innerWidth};
  });
  expect(composition.stage.width).toBeGreaterThan(composition.width*.95);
  expect(composition.tagline.bottom).toBeLessThanOrEqual(composition.menu.top);
  expect(composition.logo.bottom).toBeLessThanOrEqual(composition.menu.top);
  const bounds=await page.locator('#menu .act').evaluateAll(nodes=>nodes.map(e=>{const b=e.getBoundingClientRect();return b.height>=64&&b.bottom<=innerHeight+1&&b.top>=0;}));
  expect(bounds.every(Boolean)).toBe(true);

  if(v.width<=600){
    const checks=await page.locator('#menu .act, .scanbar .act').evaluateAll(nodes=>nodes.map(e=>{
      const b=e.getBoundingClientRect(), label=e.querySelector('.act-label')!.getBoundingClientRect();
      const panel=e.closest('#panel')!.getBoundingClientRect();
      return {id:(e as HTMLElement).dataset.id, fits:b.height>=64&&b.bottom<=Math.min(innerHeight,panel.bottom)+1&&b.top>=panel.top-1&&label.top>=b.top-1&&label.bottom<=b.bottom+1&&label.left>=b.left-1&&label.right<=b.right+1};
    }));
    expect(checks.every(x=>x.fits),JSON.stringify(checks)).toBe(true);
  }
  await test.info().attach('title-'+v.width,{body:await page.screenshot(),contentType:'image/png'});
  await twoSwitch(page,'__reader-open');
  let full='';
  const count=Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
  for(let i=0;i<count;i++){full+=' '+await page.locator('.reader-sheet').innerText();if(i<count-1)await twoSwitch(page,'__reader-next');}
  expect(full).toContain('2187.');
  expect(full).toContain('Wayfarer');
  await twoSwitch(page,'__reader-close');
  await expect(page.locator('#layout')).toHaveClass(/title-theatre/);
  await expect(page.locator('.title-logo')).toBeVisible();
 });
}
