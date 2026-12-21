import { expect, test, type Page } from '@playwright/test';
import { nextTalk, canSay } from '../../src/engine/narrative';
import { STORIES, pairKey, TRUST_WORDS } from '../../src/content/stories';
import { makeCrew } from '../../src/content/crew';
import { availableStories, storyChoiceProblem, chooseStory } from '../../src/engine/stories';
import { newGame } from '../../src/engine/game';
import { ENDING_VARIANTS, CAMPAIGN_DOCK, FINALE_ID } from '../../src/content/campaign';
import { PACK_CREW } from '../../src/content/crewPack';
import { PACK_ENCOUNTERS } from '../../src/content/packEncounters';
import { choose, startEncounter, visibleChoices, choiceProblem } from '../../src/engine/encounter';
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
    return Object.assign(lines,{restore:()=>{app.announce=original;}});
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
  await messages.evaluate(lines=>lines.restore());
  await messages.dispose();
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

const factions=Object.values(PACK_ENCOUNTERS).filter(e=>e.pack==='c03');
const recruits=Object.values(PACK_CREW).filter(c=>c.recruitEncounterId);
const endings=Object.values(ENDING_VARIANTS);

function campaignFixture(){
  const s=newGame({seed:34,difficulty:'standard',mode:'campaign'});
  s.stats.jumps=1;
  return s;
}

for(const [width,height] of [[1280,720],[390,844]]) {
  test.describe('STORY08f '+width+'x'+height,()=>{
    test.use({viewport:{width,height}});
    for(const variant of endings) test('ending '+variant.id,async({page})=>{
      expect(endings).toHaveLength(5);
      const s=campaignFixture(), rng=new Rng(1);
      s.sectorId='the_quiet_beyond';
      s.nodeId='the_quiet_beyond:exit';
      s.visited.push(s.nodeId);
      s.stats.route.push(s.nodeId);
      startEncounter(s,[],FINALE_ID,rng);
      switch(variant.id){
        case 'restore_verified': s.clues=['source_key','relay_log']; s.factionStanding.haulers=2; break;
        case 'restore_supervised': s.factionStanding.authority=2; break;
        case 'isolate_cooperative': s.clues=['crew_manifest']; s.factionStanding.choir=2; break;
        case 'destroy': s.clues=['echo_map']; break;
      }
      await loadSave(page,s);
      await twoSwitch(page,'ch-'+variant.endingId);
      await twoSwitch(page,'confirm-ok');
      await expect(page.locator('.ending-title')).toHaveText(variant.title);
      await auditReader(page,[variant.title,variant.text,variant.cost,variant.future]);
    });

    for(const recruit of recruits) test('hire '+recruit.id,async({page})=>{
      expect(recruits).toHaveLength(9);
      const s=campaignFixture(), rng=new Rng(1);
      s.inventory.scrap=25;
      const dock=recruit.id==='rafi';
      if(dock) s.nodeId='the_drift:dock';
      startEncounter(s,[],dock?CAMPAIGN_DOCK:recruit.recruitEncounterId!,rng);
      await loadSave(page,s);
      const expected=[recruit.dialogue.joined!];
      if(dock){
        await twoSwitch(page,'buy-recruit-1');
      }else{
        const hire=visibleChoices(s).find(c=>c.effects.some(effect=>effect.kind==='recruit'))!;
        await twoSwitch(page,'ch-'+hire.id);
        if(hire.confirm) await twoSwitch(page,'confirm-ok');
        expect(choose(s,[],hire.id,rng)).toBeNull();
        expect(s.crew.some(c=>c.id===recruit.id)).toBe(true);
        expected.push(s.encounter!.resultText!);
      }
      await auditReader(page,expected);
    });

    for(const contact of factions) test('faction '+contact.id,async({page})=>{
      expect(factions).toHaveLength(18);
      const s=campaignFixture(), rng=new Rng(1);
      startEncounter(s,[],contact.id,rng);
      await loadSave(page,s);
      const choice=visibleChoices(s).find(c=>!choiceProblem(s,c) && !c.chance &&
        c.id!=='leave' && !c.effects.some(effect=>effect.kind==='combat'))!;
      await twoSwitch(page,'ch-'+choice.id);
      if(choice.confirm) await twoSwitch(page,'confirm-ok');
      expect(choose(s,[],choice.id,rng)).toBeNull();
      await auditReader(page,[contact.scenes[contact.start].text,s.encounter!.resultText!]);
    });
  });
}

for(const [width,height] of [[1280,720],[390,844]]) {
  test.describe('STORY08g '+width+'x'+height,()=>{
    test.use({viewport:{width,height}});
    for(const story of Object.values(STORIES)) for(const scene of Object.values(story.scenes)){
      test(story.id+' / '+scene.id,async({page})=>{
        // Resume a specific scene. Campaign unlock conditions are tested separately.
        const s=campaignFixture();
        s.phase='bridge';
        s.encounter=null;
        for(const id of story.crewIds){
          if(!s.crew.some(c=>c.id===id)) s.crew.push(makeCrew(id));
        }
        s.stories[story.id]={status:'active',sceneId:scene.id,picks:[],result:null,doneAt:null};
        expect(availableStories(s)[0]).toBe(story.id);
        const choice=scene.choices.find(c=>!storyChoiceProblem(s,story.id,c.id))!;
        const trustLine=()=>{
          const [a,b]=story.crewIds;
          const name=(id:string)=>s.crew.find(c=>c.id===id)!.name;
          return story.kind==='pair'
            ? [`Trust between ${name(a)} and ${name(b)}: ${TRUST_WORDS[s.trust[pairKey(a,b)]??0]}.`]
            : [];
        };
        await loadSave(page,s);
        await twoSwitch(page,'br-story');
        await auditReader(page,[scene.text,...trustLine()]);
        // The gameplay panel has its own pagination before choices unlock.
        for(let i=0;i<30 && await page.locator('[data-id="story-page-next"]').count();i++){
          await twoSwitch(page,'story-page-next');
        }
        await twoSwitch(page,'sc-'+choice.id);
        if(choice.confirm) await twoSwitch(page,'confirm-ok');
        expect(chooseStory(s,[],story.id,choice.id,new Rng(1))).toBeNull();
        const progress=s.stories[story.id];
        expect(progress.result).toBeTruthy();
        await auditReader(page,[progress.result!,...trustLine()]);
      });
    }
  });
}
