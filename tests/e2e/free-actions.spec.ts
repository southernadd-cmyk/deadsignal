import {expect,test} from '@playwright/test';
import {seedSettings,twoSwitch} from './helpers';
import {newGame,resolve} from '../../src/engine/game';
import {wrap} from '../../src/storage/save';

for(const encounter of [false,true]){
 test('Journal and reader open immediately without confirmation '+(encounter?'in encounter':'on bridge'),async({page})=>{
  await seedSettings(page,{graphicsEnabled:false});
  let s=newGame({seed:42,difficulty:'standard'});
  s.narrative.push('opening');
  if(encounter){const result=resolve(s,{type:'JUMP',to:'kestrel'});if(result.error)throw Error(result.error);s=result.state;}
  await page.addInitScript(raw=>localStorage.setItem('deadsignal.save.expedition.current',raw),wrap(s));
  await page.goto('./');
  await twoSwitch(page,'title-continue');
  if(encounter)await twoSwitch(page,'enc-more');
  await twoSwitch(page,encounter?'enc-journal':'br-journal');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-journal');
  await expect(page.locator('[data-id="confirm-ok"]')).toHaveCount(0);
  await twoSwitch(page,'__reader-open');
  await expect(page.locator('.reader-sheet')).toBeVisible();
  await expect(page.locator('[data-id="confirm-ok"]')).toHaveCount(0);
 });
}
