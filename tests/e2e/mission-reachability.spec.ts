import {endingIds,endingPending} from '../fixtures/aapaEnding';
import {test,expect} from '@playwright/test';
import {newGame,resolve} from '../../src/engine/game';
import type {GameAction,GameState} from '../../src/engine/types';
import {availableDirectorChoices,availableOptionalEpisodes,directorTravelChoice} from '../../src/engine/storyDirector';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES} from '../../src/content/aapaDialogue';
import {crewExchange} from '../../src/content/aapaExchanges';
import {validateState,wrap} from '../../src/storage/save';
import {twoSwitch,seedSettings} from './helpers';

const saveKey='deadsignal.save.expedition.current';
// Prefer the low-cost corridor route before exploring alternate decisions.
// A witness proves reachability. Absence from this bounded search does not prove a dead end.
const preferred=new Set(['call.berth.3','ferryman.contact.4','golden.offer.3','golden.contract.2',
 'labyrinth.entry.4','labyrinth.workers.3','labyrinth.audit.3','other.entry.3','other.review.2',
 'shores.contact.4','vault.arrival.1','vault.report.3','vault.dispatch.2','vault.liability.3','vault.copy.3']);

function discover(){
 const witnesses=new Map<string,GameState>();
 const rejected:string[]=[];
 function visit(s:GameState){
  if(s.phase!=='bridge'||!s.director||s.director.pendingTravel)return;
  const scene=s.director.cursor.node;
  if(witnesses.has(scene))return;
  expect(validateState(s),scene).toBeNull();
  witnesses.set(scene,s);
  function advance(...actions:GameAction[]){
   let state=s;
   for(const action of actions){
    const result=resolve(state,action);
    if(result.error){rejected.push(scene+' '+JSON.stringify(action)+' '+result.error);return;}
    state=result.state;
   }
   if(state.phase==='encounter'){
    const leave=resolve(state,{type:'LEAVE'});
    if(leave.error){rejected.push(scene+' '+leave.error);return;}
    state=leave.state;
   }
   visit(state);
  }
  const leg=directorTravelChoice(s);
  if(leg)advance({type:'DIRECTOR_DEPART',choiceId:leg.id},{type:'JUMP',to:leg.destination});
  if(scene==='vault.contract_gate')advance({type:'DIRECTOR_CONTRACT'});
  const choices=availableDirectorChoices(s).sort((a,b)=>Number(preferred.has(b.id))-Number(preferred.has(a.id)));
  for(const c of choices)advance({type:'DIRECTOR_CHOOSE',choiceId:c.id});
  for(const episodeId of availableOptionalEpisodes(s))advance({type:'DIRECTOR_OPTIONAL',episodeId});
 }
 visit(newGame({seed:42,difficulty:'story',mode:'aapa'}));
 return {witnesses,rejected};
}

test('STORY06e — replay reachable mission transmissions through the scanner',async({page},info)=>{
 test.setTimeout(300000);
 const {witnesses,rejected}=discover();
 // Include different incoming choices even where they converge on one scene.
 const routes=new Map<string,GameState>();
 function capture(state:GameState){
  const d=state.director;
  if(!d||state.phase!=='bridge'||d.pendingTravel)return;
  const id=d.cursor.node+' via '+(d.picks.at(-1)?.choice??'start');
  if(!routes.has(id))routes.set(id,state);
 }
 witnesses.forEach(capture);
 for(const ending of endingIds)endingPending(ending,(_before,_action,after)=>capture(after));
 const verified:Record<string,string[]>={};
 const responses=new Set<string>();
 await page.setViewportSize({width:1440,height:900});
 await seedSettings(page,{speechEnabled:false,graphicsEnabled:false});
 await page.addInitScript(key=>{
  const save=sessionStorage.getItem('audit-state');
  if(save)localStorage.setItem(key,save);
 },saveKey);
 await page.goto('./?aapaPreview=1');
 try{
  for(const [route,state] of routes){
   const scene=state.director!.cursor.node;
   await test.step(route,async()=>{
    await page.evaluate(save=>sessionStorage.setItem('audit-state',save),wrap(state));
    await page.reload();
    await twoSwitch(page,'title-continue');
    await expect(page.locator('#app')).toHaveAttribute('data-screen','game-mission-'+scene);
    const active=page.locator('#screen-body .opening-narrative');
    const progress=page.locator('#screen-body .opening-progress');
    const total=Number((await progress.innerText()).match(/of\s+(\d+)/i)?.[1]);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(100);
    const shown:string[]=[];
    for(let i=1;i<=total;i++){
     if(i>1)await twoSwitch(page,'mission-next');
     await expect(progress).toHaveText('Transmission '+i+' of '+total);
     await expect(active).toBeVisible();
     await expect(active).toBeInViewport({ratio:1});
     shown.push((await active.innerText()).trim());
    }
    await expect(page.locator('[data-id="mission-next"]')).toHaveCount(0);
    const expected=[...(AAPA_DIALOGUE[scene]??[]),...crewExchange(state)];
    const last=state.director!.picks.at(-1);
    const response=last&&AAPA_CHOICE_RESPONSES[last.choice];
    if(last&&response&&(response.next===scene||(response.next==='@resume'&&last.resumeTo===scene))){
     expected.unshift(response.line);
    }
    let cursor=-1;
    for(const line of expected){
     cursor=shown.indexOf(line.trim(),cursor+1);
     expect(cursor,scene+' missing or out of sequence: '+line).toBeGreaterThanOrEqual(0);
    }
    if(last&&response&&shown.includes(response.line))responses.add(last.choice);
    verified[route]=shown;
   });
  }
  for(const scene of ['call.berth','ferryman.contact','golden.offer','labyrinth.entry','other.entry',
    'shores.contact','vault.arrival','vault.depart','lotus.clinic','mine.hail','finale.test','finale.shutdown','return.personal'])
   expect([...routes.values()].some(s=>s.director?.cursor.node===scene),scene).toBe(true);
 }finally{
  const untestedScenes=Object.keys(AAPA_DIALOGUE).filter(id=>AAPA_DIALOGUE[id].length&&!Object.keys(verified).some(key=>key.startsWith(id+' via ')));
  const untestedResponses=Object.keys(AAPA_CHOICE_RESPONSES).filter(id=>!responses.has(id));
  await info.attach('mission-reachability.json',{contentType:'application/json',body:JSON.stringify({
   seed:42,verified,untestedScenes,untestedResponses,rejected
  },null,2)});
 }
});
