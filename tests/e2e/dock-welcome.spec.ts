import {expect,test} from '@playwright/test';
import {newGame,dockRecruit,purchaseCost} from '../../src/engine/game';
import {INTRODUCTION} from '../../src/content/narrativeCrew';
import {PACK_CREW} from '../../src/content/crewPack';
import {wrap,unwrap} from '../../src/storage/save';
import {choose,step} from '../fixtures/aapaResume';
import {seedSettings,twoSwitch} from './helpers';

test('Read the dock introduction without repeating the purchase',async({page})=>{
 let s=choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3');
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
 s=step(s,{type:'JUMP',to:'aapa:courier'});
 s=choose(s,'ferryman.contact.4');
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:'ferryman.report.1'});
 s=step(s,{type:'JUMP',to:'aapa:supply'});
 const id=dockRecruit(s),cost=purchaseCost(s,'recruit',1);
 s.inventory.scrap=cost;
 const key='deadsignal.save.expedition.current';
 await page.setViewportSize({width:1024,height:768});
 await seedSettings(page,{graphicsEnabled:false,textSize:26,speechEnabled:false});
 await page.addInitScript(({key,save})=>localStorage.setItem(key,save),{key,save:wrap(s)});
 await page.goto('./?aapaPreview=1');
 await twoSwitch(page,'title-continue');
 await twoSwitch(page,'buy-recruit-1');
 await twoSwitch(page,'confirm-ok');
 const app=page.locator('#app');
 await expect(app).toHaveAttribute('data-screen','crew-talk');
 const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
 const committed=await raw();
 const after=unwrap(committed!).state!;
 expect(after.inventory.scrap).toBe(0);
 expect(after.crew.filter(c=>c.id===id)).toHaveLength(1);
 let shown='';
 for(let i=0;i<20;i++){
  const body=page.locator('#screen-body');
  await expect(body).toBeVisible();
  shown+=await body.innerText();
  if(!await page.locator('[data-id="story-page-next"]').count())break;
  await twoSwitch(page,'story-page-next');
 }
 for(const line of [...INTRODUCTION[id].map(l=>l.text),PACK_CREW[id].dialogue.joined]){
  if(!line)continue;
  expect(shown.replace(/\s/g,'')).toContain(line.replace(/\s/g,''));
 }
 await twoSwitch(page,'hire-return');
 await expect(app).toHaveAttribute('data-screen','game-dock');
 expect(await raw()).toBe(committed);
});
