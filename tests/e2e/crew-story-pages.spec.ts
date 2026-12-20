import {suspendedAt} from '../fixtures/aapaResume';
import {availableStories,currentScene,storyChoiceProblem} from '../../src/engine/stories';
import {test,expect} from '@playwright/test';
import {newGame} from '../../src/engine/game';
import {nextTalk,canSay} from '../../src/engine/narrative';
import {wrap,unwrap} from '../../src/storage/save';
import {seedSettings,twoSwitch,oneSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
for(const id of ['mara','ivo','nia']){
 test('Read the entire personal conversation with '+id,async({page})=>{
  const one=id==='ivo';
  const state=newGame({seed:42,difficulty:'story',mode:'aapa'});
  const talk=nextTalk(state,id)!;
  const lines=talk.lines.filter(l=>canSay(state,l));
  expect(lines.length).toBeGreaterThan(0);
  await page.setViewportSize(one?{width:1024,height:768}:{width:390,height:844});
  await seedSettings(page,{inputMode:one?'one':'two',textSize:26,graphicsEnabled:false,speechEnabled:false});
  await page.addInitScript(({key,save})=>localStorage.setItem(key,save),{key,save:wrap(state)});
  await page.goto('./?aapaPreview=1');
  const select=(target:string)=>one?oneSwitch(page,target):twoSwitch(page,target);
  for(const target of ['title-continue','mission-ship','mission-crew','cr-'+id,'cr-talk-'+id])await select(target);
  await expect(page.locator('#app')).toHaveAttribute('data-screen','crew-talk');
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const committed=await raw();
  expect(unwrap(committed!).state!.narrative).toContain('talk:'+id+':'+talk.index);
  const body=page.locator('#screen-body');
  const pages:string[]=[];
  for(let i=0;i<30;i++){
   await expect(body).toBeVisible();
   pages.push(await body.innerText());
   if(!await page.locator('[data-id="story-page-next"]').count())break;
   await expect(page.locator('[data-id="talk-continue"]')).toHaveCount(0);
   await select('story-page-next');
  }
  const compact=(s:string)=>s.replace(/\s/g,'');
  let remaining=compact(pages.join(''));
  for(const line of lines){
   const text=compact(line.text);
   expect(remaining).toContain(text);
   remaining=remaining.slice(remaining.indexOf(text)+text.length);
  }
  if(pages.length>1){
   await select('story-page-previous');
   await expect(body).toHaveText(pages.at(-2)!);
   await select('story-page-next');
  }
  await select('talk-continue');
  await expect(page.locator('#app')).toHaveAttribute('data-screen','game-crew');
  expect(await raw()).toBe(committed);
 });
}

test('Read a side story before choosing and read its complete consequence',async({page})=>{
 const state=suspendedAt('vault.depart');
 const options=availableStories(state).flatMap(id=>currentScene(state,id).choices
  .filter(c=>!c.confirm&&!storyChoiceProblem(state,id,c.id)).map(choice=>({id,choice})));
 expect(options.length).toBeGreaterThan(0);
 const {id,choice}=options[0];
 await page.setViewportSize({width:1024,height:768});
 await seedSettings(page,{textSize:26,graphicsEnabled:false,speechEnabled:false});
 await page.addInitScript(({key,save})=>localStorage.setItem(key,save),{key,save:wrap(state)});
 await page.goto('./?aapaPreview=1');
 for(const target of ['title-continue','mission-ship','mission-crew','cr-stories','st-'+id])await twoSwitch(page,target);
 const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
 const read=async(expected:string)=>{
  const before=await raw();
  const body=page.locator('#screen-body');
  let shown='';
  for(let i=0;i<40;i++){
   await expect(body).toBeVisible();
   shown+=await body.innerText();
   if(!await page.locator('[data-id="story-page-next"]').count())break;
   await expect(page.locator('[data-id^="sc-"],[data-id="story-continue"]')).toHaveCount(0);
   await twoSwitch(page,'story-page-next');
  }
  expect(shown.replace(/\s/g,'')).toContain(expected.replace(/\s/g,''));
  expect(await raw()).toBe(before);
 };
 await read(currentScene(state,id).text);
 await twoSwitch(page,'sc-'+choice.id);
 const result=unwrap((await raw())!).state!.stories[id].result!;
 expect(result).toContain(choice.result);
 await read(result);
 await twoSwitch(page,'story-continue');
});
