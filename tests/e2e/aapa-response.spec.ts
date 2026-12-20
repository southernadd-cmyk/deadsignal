import { CONVERSATIONS } from '../../src/content/narrativeCrew';
import { expect, test } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { AAPA_DIALOGUE, AAPA_CHOICE_RESPONSES } from '../../src/content/aapaDialogue';
import { wrap, unwrap } from '../../src/storage/save';
import { seedSettings, twoSwitch, oneSwitch } from './helpers';

const saveKey='deadsignal.save.expedition.current';
for(const mode of ['one','two'] as const){
  test('AAPA committed response, speech, repeat and resume ('+mode+' switch)',async({page})=>{
    test.setTimeout(90000);
    await page.setViewportSize({width:1440,height:900});
    await seedSettings(page,{inputMode:mode, graphicsEnabled:false,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
    await page.addInitScript(({key,save})=>{
      if(!sessionStorage.getItem('aapa-response-seeded')){
        localStorage.setItem(key,save);
        sessionStorage.setItem('aapa-response-seeded','1');
      }
      const w=window as unknown as Window & {aapaUtterances:string[]};
      w.aapaUtterances=[];
      // Capture Web Speech output, not just a live-region label. Finish promptly for scanner tests.
      window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
        w.aapaUtterances.push(u.text);
        setTimeout(()=>u.dispatchEvent(new Event('end')),0);
      };
      window.speechSynthesis.cancel=()=>{};
    },{key:saveKey,save:wrap(newGame({seed:42,difficulty:'story',mode:'aapa'}))});
    const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
    const body=page.locator('#screen-body');
    const response=AAPA_CHOICE_RESPONSES['call.berth.1'].line;
    const utterances=()=>page.evaluate(()=>(window as unknown as Window & {aapaUtterances:string[]}).aapaUtterances);
    const raw=()=>page.evaluate(key=>localStorage.getItem(key),saveKey);
    await page.goto('./?aapaPreview=1');
    await select('title-continue');
    const before=await raw();
    for(const [index,line] of AAPA_DIALOGUE['call.berth'].entries()){
      await expect(body).toContainText(line);
      await expect(body).not.toContainText(response);
      if(index<AAPA_DIALOGUE['call.berth'].length-1)await select('mission-next');
    }
    expect(await raw()).toBe(before);
    expect((await utterances()).some(t=>t.includes(response))).toBe(false);
    await select('mission-call.berth.1');
    await expect(body).toContainText(response);
    await expect.poll(async()=> (await utterances()).some(t=>t.includes(response))).toBe(true);
    const committed=await raw();
    expect(committed).not.toBeNull();
    expect(unwrap(committed!).state?.director?.picks).toEqual([{scene:'call.berth',choice:'call.berth.1'}]);
    await select('mission-next');
    await expect(body).toContainText(AAPA_DIALOGUE['call.depart'][0]);
    await select('mission-previous');
    await expect(body).toContainText(response);
    await select('mission-repeat');
    await expect(body).toContainText(response);
    expect(await raw()).toBe(committed);
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
    await page.reload();
    await select('title-continue');
    await expect(body).toContainText(response);
    await expect.poll(async()=> (await utterances()).some(t=>t.includes(response))).toBe(true);
    expect(unwrap((await raw())!).state?.director?.picks).toEqual([{scene:'call.berth',choice:'call.berth.1'}]);
    const resumed=await raw();
    const beats=CONVERSATIONS.find(c=>c.id==='n01_n04_conv_mara_ivo_01')!.lines;
    expect(beats).toHaveLength(4);
    for(const line of [...AAPA_DIALOGUE['call.depart'],...beats.map(b=>b.text)]){
      await select('mission-next');
      const active=page.locator('#screen-body .opening-narrative');
      await expect(active).toContainText(line);
      await expect(active).toBeInViewport({ratio:1});
      await expect.poll(async()=> (await utterances()).some(t=>t.includes(line))).toBe(true);
    }
    expect(await raw()).toBe(resumed);
  });
}
