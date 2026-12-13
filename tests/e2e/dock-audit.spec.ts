import { expect,test } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { wrap } from '../../src/storage/save';
import { seedSettings,twoSwitch } from './helpers';

for(const v of [{width:1736,height:768,textSize:22},{width:1024,height:768,textSize:22},{width:360,height:740,textSize:26}]){
 test('Dock audit '+v.width+' / '+v.textSize,async({page},info)=>{
  await page.setViewportSize({width:v.width,height:v.height});
  await seedSettings(page,{textSize:v.textSize,graphicsEnabled:true});
  const s=newGame({seed:2,difficulty:'standard'});
  s.nodeId='lantern';s.visited.push('lantern');s.phase='encounter';
  s.encounter={id:'dock_lantern',sceneId:'shop',rolls:{},revealed:[],resultText:null,done:false,bought:{}};
  s.inventory.scrap=30;s.equipment.stock={lantern:{ion_disruptor:1}};
  await page.addInitScript(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(s));
  await page.goto('./');await twoSwitch(page,'title-continue');
  await expect(page.locator('#layout')).toHaveClass(/dock-theatre/);
  const check=async(name:string)=>{
   await info.attach(name,{body:await page.screenshot(),contentType:'image/png'});
   const issues=await page.evaluate(()=>{
    const scope=document.querySelector('.modal')??document.querySelector('#layout')!;
    return [...scope.querySelectorAll<HTMLElement>('[data-scan]')].flatMap(el=>{
     const r=el.getBoundingClientRect();const l=el.querySelector('.act-label')?.getBoundingClientRect();
     return r.width<1||r.height<1||r.top< -2||r.left< -2||r.bottom>innerHeight+2||r.right>innerWidth+2||!!l&&(l.top<r.top-2||l.bottom>r.bottom+2||l.left<r.left-2||l.right>r.right+2)?[el.dataset.id]:[];
    });
   });
   expect(issues,name).toEqual([]);
  };
  await check('dock-root');
  if(!await page.locator('[data-id=dock-gear]').count())await twoSwitch(page,'__more');
  await twoSwitch(page,'dock-gear');await check('hardware');
  await twoSwitch(page,'hw-shop');await check('shop');
  const before=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
  await twoSwitch(page,'hw-buy-ion_disruptor');
  await expect(page.locator('.modal')).toContainText('Pay 8 scrap');
  await check('purchase-confirmation');
  await twoSwitch(page,'confirm-cancel');
  expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(before);
 });
}
