import {expect,test} from '@playwright/test';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES,aapaMissionLines} from '../../src/content/aapaDialogue';
import {wrap,unwrap} from '../../src/storage/save';
import {suspendedAt} from '../fixtures/aapaResume';
import {seedSettings,oneSwitch,twoSwitch} from './helpers';

const key='deadsignal.save.expedition.current';
// All supported optional return windows; Sacred Mine can open in two places.
const cases=[
 ['04','golden.depart',['lotus.clinic.3'],'lotus.end.1','one'],
 ['05','golden.depart',['gift.offer.2'],'gift.end.1','two'],
 ['08','other.exit',['broken.entry.1','broken.decision.2'],'broken.end.1','two'],
 ['09','golden.depart',['mine.hail.3','mine.trade.1'],'mine.end.1','two'],
 ['09','other.exit',['mine.hail.4'],'mine.end.1','two'],
 ['12','vault.depart',['sirens.signal.3'],'sirens.end.1','two'],
] as const;

for(const [episode,resume,choices,finish,mode] of cases){
 test('STORY05h optional '+episode+' at '+resume+' reads before choosing and resumes ('+mode+')',async({page})=>{
  test.setTimeout(180000);
  const start=suspendedAt(resume);
  await page.setViewportSize({width:1440,height:900});
  await seedSettings(page,{inputMode:mode,graphicsEnabled:false,textSize:26,speechEnabled:true,holdScanForSpeech:false,scanIntervalMs:500,firstDwellMs:500});
  await page.addInitScript(({key,save})=>{
   if(!sessionStorage.getItem('story05h-seeded')){
    localStorage.setItem(key,save);sessionStorage.setItem('story05h-seeded','1');
   }
   const w=window as unknown as Window & {integrationUtterances:string[]};
   w.integrationUtterances=[];
   window.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{
    w.integrationUtterances.push(u.text);setTimeout(()=>u.dispatchEvent(new Event('end')),0);
   };
   window.speechSynthesis.cancel=()=>{};
  },{key,save:wrap(start)});
  const select=(id:string)=>mode==='one'?oneSwitch(page,id):twoSwitch(page,id);
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const saved=async()=>unwrap((await raw())!).state!;
  const spoken=()=>page.evaluate(()=>(window as unknown as Window & {integrationUtterances:string[]}).integrationUtterances);
  const passage=page.locator('.opening-narrative');
  const screen=page.locator('#app');
  const read=async(nextAction:string,checkSpeech:boolean)=>{
   const original=await raw(),s=await saved(),d=s.director!;
   await expect(screen).toHaveAttribute('data-screen','game-mission-'+d.cursor.node);
   const authored=aapaMissionLines(d.cursor.node,d.picks);
   expect(authored.length,d.cursor.node).toBeGreaterThan(0);
   const seen:string[]=[];
   for(let i=0;i<32;i++){
    await expect(passage).toBeVisible();
    const line=await passage.innerText();
    seen.push(line);
    if(checkSpeech)await expect.poll(async()=> (await spoken()).some(t=>t.includes(line))).toBe(true);
    expect(await page.evaluate(()=>{
     const root=document.documentElement,body=document.querySelector('#screen-body')!,p=body.querySelector('.opening-narrative')!;
     const b=body.getBoundingClientRect(),r=p.getBoundingClientRect();
     return root.scrollHeight<=innerHeight+2&&root.scrollWidth<=innerWidth+2&&body.scrollTop===0&&r.bottom<=b.bottom+2&&r.right<=b.right+2;
    })).toBe(true);
    if(!await page.locator('[data-id="mission-next"]').count())break;
    await expect(page.locator('[data-id="'+nextAction+'"]')).toHaveCount(0);
    await select('mission-next');
   }
   await expect(page.locator('[data-id="mission-next"]')).toHaveCount(0);
   // Additional guarded historical lines may occur; preserve all authored lines in order.
   let offset=0;
   for(const line of authored){
    const index=seen.indexOf(line,offset);
    expect(index,'missing or out-of-order line at '+d.cursor.node+': '+line).toBeGreaterThanOrEqual(offset);
    offset=index+1;
   }
   expect(await raw()).toBe(original);
  };
  await page.goto('./?aapaPreview=1');await select('title-continue');
  await read('mission-optional',false);
  await select('mission-optional');await select('mission-ep-'+episode);
  const entered=await saved();
  expect(entered.director!.cursor.resume).toBe(resume);
  const returnLine=AAPA_CHOICE_RESPONSES[finish].line;
  for(const choice of [...choices,finish]){
   await read('mission-'+choice,true);
   expect((await spoken()).some(t=>t.includes(returnLine))).toBe(false);
   await select('mission-'+choice);
  }
  const after=await saved(),committed=await raw();
  expect(after.director!.cursor.node).toBe(resume);
  expect(after.director!.cursor.resume).toBeNull();
  expect(after.director!.cursor.completed.filter(e=>e===episode)).toHaveLength(1);
  expect(after.nodeId).toBe(start.nodeId);
  expect(after.stats.jumps).toBe(start.stats.jumps);
  await expect(passage).toHaveText(returnLine);
  await expect.poll(async()=> (await spoken()).some(t=>t.includes(returnLine))).toBe(true);
  await select('mission-next');await expect(passage).toHaveText(AAPA_DIALOGUE[resume][0]);
  await select('mission-previous');await expect(passage).toHaveText(returnLine);
  expect(await raw()).toBe(committed);
  await page.reload();await select('title-continue');
  await expect(passage).toHaveText(returnLine);
  expect(await saved()).toEqual(after);
 });
}
