import { expect, test, type Page } from '@playwright/test';
import { nextTalk, canSay } from '../../src/engine/narrative';
import { newGame } from '../../src/engine/game';
import { choose, startEncounter } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';


async function loadSave(page: Page, s: GameState) {
  await seedSettings(page, {textSize:26});
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07c-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07c-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
  if (await page.locator('[data-id=opening-skip]').count()) await twoSwitch(page, 'opening-skip');
}



const compact = (text:string) => text.replace(/\s+/g, '');




async function auditReader(page:Page, expected:string[]) {
  await expect(page.locator('html')).toHaveCSS('font-size','26px');
  // Capture the text sent to speech, preserving the real switch and announcement paths.
  const messages=await page.evaluateHandle(()=>{
    const app=(window as unknown as {__deadsignal:{announce:(text:string)=>void}}).__deadsignal;
    const original=app.announce.bind(app);
    const lines:string[]=[];
    app.announce=text=>{lines.push(text);original(text);};
    return lines;
  });
  await twoSwitch(page,'__reader-open');
  const body=page.locator('#screen-body');
  const sheet=body.locator('.reader-sheet');
  await expect(sheet).toBeVisible();
  const count=Number(await body.getAttribute('data-total-pages'));
  expect(count).toBeGreaterThan(0);
  let all='';
  for(let n=1;n<=count;n++){
    if(n>1) await twoSwitch(page,'__reader-next');
    await expect(body).toHaveAttribute('data-current-page',String(n));
    const text=compact(await sheet.innerText());
    expect(text.length).toBeGreaterThan(0);
    expect(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1)).toBe(true);
    const automatic=await messages.evaluate(lines=>lines.splice(0));
    expect(automatic.some(line=>compact(line).endsWith(text))).toBe(true);
    await twoSwitch(page,'__reader-repeat');
    const repeated=await messages.evaluate(lines=>lines.splice(0));
    expect(repeated.map(compact)).toContain(text);
    all+=text;
  }
  for(const passage of expected) expect(all).toContain(compact(passage));
  await twoSwitch(page,'__reader-close');
  // Crew dialogue uses reader-sheet for its own pages after returning to actions.
  await expect(page.locator('[data-id="__reader-close"]')).toHaveCount(0);
  await expect(page.locator('[data-id="__reader-open"]')).toBeVisible();
}

for(const [width,height] of [[1280,720],[390,844]]) {
  for(const screen of ['journal','crew','ending']) {
    test('STORY08e '+screen+' reading and replay at '+width+'x'+height,async({page})=>{
      await page.setViewportSize({width,height});
      const s=newGame({seed:34,difficulty:'standard',mode:'campaign'});
      s.stats.jumps=1;
      if(screen==='ending'){
        s.sectorId='the_quiet_beyond';
        s.nodeId='the_quiet_beyond:exit';
        s.visited.push(s.nodeId);
        s.stats.route.push(s.nodeId);
        const rng=new Rng(1);
        startEncounter(s,[],'c06_final',rng);
        s.clues=['crew_manifest'];
        s.factionStanding.choir=2;
        await loadSave(page,s);
        await twoSwitch(page,'ch-isolate');
        await twoSwitch(page,'confirm-ok');
        await expect(page.locator('.ending-title')).toHaveText('Many Small Lights');
        expect(choose(s,[],'isolate',rng)).toBeNull();
        await auditReader(page,[s.result!.text,'Ending: isolate (Many Small Lights)']);
        return;
      }
      s.phase='bridge';
      s.encounter=null;
      await loadSave(page,s);
      if(screen==='journal'){
        await twoSwitch(page,'br-journal');
        await auditReader(page,['Full log','Radio names','Relationships',...s.log.map(entry=>entry.text)]);
        await twoSwitch(page,'back-main');
      }else{
        const talk=nextTalk(s,'mara')!;
        // The reader places the speaker and quoted words in adjacent paragraphs.
        // Keep dialogue punctuation intact, including any colons within the quote.
        const lines=talk.lines.filter(line=>canSay(s,line)).map(line=>{
          const speaker=line.crew ? s.crew.find(c=>c.id===line.crew)!.name : line.label;
          return speaker ? `${speaker} "${line.text}"` : line.text;
        });
        expect(lines.length).toBeGreaterThan(0);
        await twoSwitch(page,'br-crew');
        await twoSwitch(page,'cr-mara');
        await twoSwitch(page,'cr-talk-mara');
        await auditReader(page,lines);
        for(let i=0;i<30 && await page.locator('[data-id="story-page-next"]').count();i++){
          await twoSwitch(page,'story-page-next');
        }
        await twoSwitch(page,'talk-continue');
        await expect(page.locator('[data-id="cr-mara"]')).toBeVisible();
      }
    });
  }
}
