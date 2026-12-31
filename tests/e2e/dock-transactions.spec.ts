import {expect,test} from '@playwright/test';
import {newGame,resolve,purchaseCost,PRICES} from '../../src/engine/game';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const item of ['fuel','supplies','parts','hull','recruit','sell','debt'] as const){
 test('dock review preserves state on cancel and commits once: '+item,async({page})=>{
  const s=newGame({seed:2,difficulty:'standard'});
  s.nodeId='lantern';s.visited.push('lantern');s.phase='encounter';
  s.encounter={id:'dock_lantern',sceneId:'shop',rolls:{},revealed:[],resultText:null,done:false,bought:{}};
  s.inventory.scrap=100;s.inventory.parts=1;s.ship.hull=s.ship.hullMax-1;
  s.debt=item==='debt'?4:0;
  s.crew[0].perks.push('negotiator');s.factionStanding.haulers=2;
  const action=item==='sell'?{type:'SELL' as const,item:'parts' as const}
   :item==='debt'?{type:'PAY_DEBT' as const}:{type:'BUY' as const,item,qty:1};
  const cost=item==='sell'?-PRICES.sellParts:item==='debt'?s.debt:purchaseCost(s,item,1);
  const expected=resolve(s,action).state;
  await page.setViewportSize({width:360,height:740});
  await seedSettings(page,{graphicsEnabled:false,textSize:26,speechEnabled:false});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw:wrap(s)});
  await page.goto('./');await twoSwitch(page,'title-continue');
  const id=item==='sell'?'dock-sell':item==='debt'?'dock-debt':'buy-'+item+'-1';
  // Large text on a phone can put a trade on a later page of the list.
  const pick=async()=>{
   for(let i=0;i<4&&!await page.locator('[data-id="'+id+'"]').count();i++)await twoSwitch(page,'__more');
   await twoSwitch(page,id);
  };
  const open=async()=>{
   if(['fuel','supplies','parts','sell'].includes(item))await twoSwitch(page,'dock-buy');
   if(['parts','sell'].includes(item)){
    for(let i=0;i<4&&!await page.locator('[data-id="dock-parts"]').count();i++)await twoSwitch(page,'__more');
    await twoSwitch(page,'dock-parts');
   }
   if(item==='hull')await twoSwitch(page,'dock-hull');
   await pick();
  };
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const before=await raw();
  await open();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toContainText('Scrap goes from 100 to '+(100-cost));
  await expect(dialog.locator('button[data-id]').first()).toHaveAttribute('data-id','confirm-cancel');
  expect(await raw()).toBe(before);
  // A held Select/repeat never crosses from Cancel to Confirm.
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  await expect(dialog).toHaveCount(0);
  expect(await raw()).toBe(before);
  // Cancel restores the trade sub-list, so reopen only the transaction.
  await pick();
  await twoSwitch(page,'confirm-ok');
  const committed=await raw(),after=unwrap(committed!).state!;
  expect(after.inventory).toEqual(expected.inventory);
  expect(after.ship.hull).toBe(expected.ship.hull);
  expect(after.debt).toBe(expected.debt);
  expect(after.crew.map(c=>c.id)).toEqual(expected.crew.map(c=>c.id));
  if(item==='recruit'){
   while(await page.locator('[data-id="story-page-next"]').count())await twoSwitch(page,'story-page-next');
   await twoSwitch(page,'hire-return');
   expect(await raw()).toBe(committed);
  }
 });
}
