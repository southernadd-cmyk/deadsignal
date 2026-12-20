import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {seedSettings,twoSwitch} from './helpers';
import {newGame} from '../../src/engine/game';
import {wrap} from '../../src/storage/save';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES} from '../../src/content/aapaDialogue';
import {STORIES} from '../../src/content/stories';
import {ENCOUNTERS,ENDINGS} from '../../src/content/encounters';
import * as crew from '../../src/content/narrativeCrew';
import type * as Reader from '../../src/ui/layout-pages';

const groups:Record<string,string[]>={
  missions:Object.values(AAPA_DIALOGUE).flat(),
  responses:Object.values(AAPA_CHOICE_RESPONSES).map(c=>c.line),
  encounters:Object.values(ENCOUNTERS).flatMap(e=>Object.values(e.scenes).map(s=>s.text)),
  stories:Object.values(STORIES).flatMap(e=>Object.values(e.scenes).map(s=>s.text)),
  endings:Object.values(ENDINGS).map(e=>e.text),
  crew:[crew.TITLE_HOOK,...[...crew.OPENING,...crew.TUTORIAL_OPENER,...crew.OPENING_RADIO,
    ...crew.N03_LINES,...crew.DEPARTURE,...Object.values(crew.INTRODUCTION).flat(),...Object.values(crew.MILESTONE).flat(),
    ...Object.values(crew.RECRUIT_MEETING).flat(),...Object.values(crew.TALKS).flat(2),
    ...crew.CONVERSATIONS.flatMap(c=>c.lines)].map(l=>l.text)]
};

for(const [width,height,textSize] of [[1440,900,18],[1024,768,26],[390,844,26]]){
 test('Narrative visibility '+width+'x'+height+' at '+textSize+'px',async({page},info)=>{
  await page.setViewportSize({width,height});
  await seedSettings(page,{graphicsEnabled:false,speechEnabled:false,textSize});
  await page.addInitScript(save=>localStorage.setItem('deadsignal.save.expedition.current',save),
    wrap(newGame({seed:42,difficulty:'story',mode:'aapa'})));
  await page.goto('./?aapaPreview=1');
  await twoSwitch(page,'title-continue');
  const active=page.locator('#screen-body .opening-narrative');
  for(const [i,line] of AAPA_DIALOGUE['call.berth'].entries()){
    if(i)await twoSwitch(page,'mission-next');
    await expect(active).toHaveText(line);
    await expect(active).toBeVisible();
    if(width>=1024)await expect(active).toBeInViewport({ratio:1});
  }
  await twoSwitch(page,'__reader-open');
  await expect(page.locator('#screen-body .reader-sheet')).toBeVisible();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  // Run the production pagination module in the real reading station. No test
  // hook or story data is added to the published game.
  const source=stripTypeScriptTypes(readFileSync('src/ui/layout-pages.ts','utf8'));
  await page.addScriptTag({content:source.replace(/^export function /gm,'function ')+
    '\nwindow.auditReader={buildReadingPages,showReadingPage,fitStoryType};'});
  const report=await page.evaluate(corpus=>{
    const api=(window as unknown as {auditReader:typeof Reader}).auditReader;
    const host=document.querySelector<HTMLElement>('#screen-body')!;
    const problems:string[]=[];
    const counts:Record<string,number>={};
    const normal=(s:string)=>s.replace(/\s+/g,' ').trim();
    for(const [group,lines] of Object.entries(corpus)){
      counts[group]=0;
      for(const [index,line] of lines.entries()){
        if(!line.trim())continue;
        const input=document.createElement('p');
        input.textContent=line;
        const pages=api.buildReadingPages(host,input.outerHTML);
        let read='';
        const label=group+'['+index+'] '+line.slice(0,50);
        pages.forEach((html,i)=>{
          api.showReadingPage(host,html,i,pages.length);
          const sheet=host.querySelector<HTMLElement>('.reader-sheet')!;
          const p=sheet.querySelector<HTMLElement>('p');
          if(p&&sheet.children.length===1)api.fitStoryType(sheet,p);
          read+=sheet.textContent;
          const rect=sheet.getBoundingClientRect();
          if(!sheet.innerText.trim()||rect.top< -2||rect.left< -2||
            rect.right>innerWidth+2||rect.bottom>innerHeight+2||
            sheet.scrollWidth>sheet.clientWidth+2||sheet.scrollHeight>sheet.clientHeight+2)
            problems.push(label+' clipped or blank page '+(i+1));
        });
        if(normal(read)!==normal(line))problems.push(label+' changed during pagination');
        counts[group]++;
      }
    }
    return {counts,problems};
  },groups);
  await info.attach('visibility-'+width+'.json',{body:JSON.stringify(report,null,2),contentType:'application/json'});
  for(const n of Object.values(report.counts))expect(n).toBeGreaterThan(0);
  expect(report.problems).toEqual([]);
 });
}
