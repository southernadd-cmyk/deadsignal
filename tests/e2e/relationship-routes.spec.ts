import {test,expect} from '@playwright/test'
import type {GameState,GameAction} from '../../src/engine/types'
import {wrap,unwrap} from '../../src/storage/save'
import {seedSettings,twoSwitch} from './helpers'
import {newGame,resolve} from '../../src/engine/game'
import {visibleChoices} from '../../src/engine/encounter'
import {availableStories,currentScene,storyChoiceProblem} from '../../src/engine/stories'
import {SECTORS} from '../../src/content/sectors'
import {STORIES,type StoryChoice} from '../../src/content/stories'
import {PACK_CREW} from '../../src/content/crewPack'
function route(seed:number,pair:string){
 let s:GameState=newGame({seed,difficulty:'story',mode:'campaign'})
 const ids=STORIES[pair].crewIds
 const targets=ids.filter(id=>id!=='rafi').map(id=>PACK_CREW[id].recruitEncounterId).filter(Boolean)
 if(targets.length&&!targets.some(t=>t&&s.campaign!.used.includes(t)))return
 const records:{before:GameState,id:string,choice:StoryChoice,result:string}[]=[]
 function play(a:GameAction){
 const r=resolve(s,a)
 if(r.error)return false
 s=r.state
 return true
 }
 play({type:'OPENING_DONE'})
 for(let i=0;i<90;i++){
 if(s.phase==='encounter'){
 const e=s.encounter!
 if(e.id==='campaign_dock'){
 if(ids.includes('elias'))for(let n=0;n<6;n++)play({type:'BUY',item:'supplies',qty:1})
 if(ids.includes('rafi')&&!s.crew.some(c=>c.id==='rafi'))play({type:'BUY',item:'recruit',qty:1})
 play({type:'LEAVE'});continue}
 if(e.done){play({type:'LEAVE'});continue}
 const choices=visibleChoices(s)
 const pick=choices.find(c=>targets.includes(e.id)&&c.effects.some(x=>x.kind==='recruit'))??choices.find(c=>c.id==='leave')
 if(![...(pick?[pick]:[]),...choices].some(c=>play({type:'CHOOSE',choiceId:c.id})))return
 continue
 }
 if(s.phase!=='bridge')return
 const id=records.length?pair+'_followup':pair
 if(availableStories(s).includes(id)){
 const choice=currentScene(s,id).choices.find(c=>!c.confirm&&!storyChoiceProblem(s,id,c.id))
 if(!choice)return
 const before=s
 if(!play({type:'STORY_CHOOSE',storyId:id,choiceId:choice.id}))return
 records.push({before,id,choice,result:s.stories[id].result!})
 if(records.length===2)return records
 }
 if(s.nodeId.endsWith(':exit')){if(!play({type:'NEXT_SECTOR'}))return;continue}
 const edges=SECTORS[s.sectorId].nodes[s.nodeId].edges
 const edge=edges.find(e=>targets.includes(s.campaign!.assigned[e.to]))??edges[0]
 if(!edge||!play({type:'JUMP',to:edge.to}))return
 }
}

const seeds:Record<string,number>={
 ivo__mara:1,mara__nia:1,ivo__rafi:1,ivo__tomas:78,dax__nia:3,nia__vesper:59,
 dax__elias:208,elias__lyra:43,mara__sana:5,amara__mara:11,kit__vesper:193,kit__lyra:45
}
const key='deadsignal.save.expedition.current'
for(const pair of Object.values(STORIES).filter(p=>p.kind==='pair'&&!p.prerequisite)){
 test('Relationship and follow-up: '+pair.title,async({page})=>{
  const seed=seeds[pair.id.slice(5)]
  expect(seed).toBeDefined()
  const records=route(seed,pair.id)
  expect(records).toHaveLength(2)
  await page.setViewportSize({width:1024,height:768})
  await seedSettings(page,{graphicsEnabled:false,speechEnabled:false,textSize:26})
  await page.addInitScript(k=>{
   const save=sessionStorage.getItem('pair-save')
   if(save)localStorage.setItem(k,save)
  },key)
  await page.goto('./')
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key)
  async function read(text:string){
   const prior=await raw()
   let shown=''
   for(let i=0;i<30;i++){
    const body=page.locator('#screen-body')
    await expect(body).toBeVisible()
    shown+=await body.innerText()
    if(!await page.locator('[data-id="story-page-next"]').count())break
    await expect(page.locator('[data-id^="sc-"],[data-id="story-continue"]')).toHaveCount(0)
    await twoSwitch(page,'story-page-next')
   }
   expect(shown.replace(/\s/g,'')).toContain(text.replace(/\s/g,''))
   expect(await raw()).toBe(prior)
  }
  for(const {before,id,choice,result} of records!){
   await page.evaluate(save=>sessionStorage.setItem('pair-save',save),wrap(before))
   await page.reload()
   for(const target of ['title-continue','br-crew','cr-stories','st-'+id]){
    if(!await page.locator('[data-id="'+target+'"]').count()&&await page.locator('[data-id="__more"]').count())
     await twoSwitch(page,'__more')
    await twoSwitch(page,target)
   }
   await read(currentScene(before,id).text)
   await twoSwitch(page,'sc-'+choice.id)
   await read(result)
   const saved=unwrap((await raw())!).state!
   expect(saved.stories[id].status).toBe('completed')
   expect(saved.stories[id].result).toBe(result)
   await twoSwitch(page,'story-continue')
  }
 })
}
