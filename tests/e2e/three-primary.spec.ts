import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

// CI uses Chromium's software GPU so the real Three.js path is exercised.
test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}});

async function open(page:Page){
  await seedSettings(page,{graphicsEnabled:true});
  await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),
    wrap(newGame({seed:42,difficulty:'standard'})));
  await page.goto('./');
  await twoSwitch(page,'title-continue');
  await expect(page.locator('#layout')).toHaveAttribute('data-screen','opening');
}
test('bundled Three.js renders opening and bridge without fallback',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await open(page);
  await expect(page.locator('#scene-zone')).toHaveAttribute('data-backend','Three.js');
  await twoSwitch(page,'opening-skip');
  await expect(page.locator('#layout')).toHaveAttribute('data-screen','game-bridge');
  await expect(page.locator('#scene-zone')).toHaveAttribute('data-backend','Three.js');
  await test.info().attach('three-primary-bridge',{body:await page.screenshot(),contentType:'image/png'});
  expect(errors).toEqual([]);
});
test('unavailable WebGL still permits Canvas3D gameplay',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(this:HTMLCanvasElement,type:string,...args:unknown[]){
      if(type==='webgl2'||type==='webgl'||type==='experimental-webgl')return null;
      return Reflect.apply(original,this,[type,...args]);
    }});
  });
  await open(page);
  await expect(page.locator('#scene-zone')).toHaveAttribute('data-backend','Canvas3D software fallback');
  await twoSwitch(page,'opening-skip');
  await expect(page.locator('#layout')).toHaveAttribute('data-screen','game-bridge');
  await expect(page.locator('#scene-zone')).toHaveAttribute('data-backend','Canvas3D software fallback');
});
