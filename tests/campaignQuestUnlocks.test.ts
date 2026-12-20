import {expect,it} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import type {GameAction} from '../src/engine/types';
import {availableStories,currentScene,storyChoiceProblem} from '../src/engine/stories';
import {visibleChoices} from '../src/engine/encounter';
import {QUEST_OF} from '../src/content/stories';
import {PACK_CREW} from '../src/content/crewPack';
import {SECTORS} from '../src/content/sectors';

// Separate campaigns respect the crew limit. Never edit stats, progress or encounter rolls.
const seeds:Record<string,number>={
 mara:1,ivo:1,nia:1,elias:15,sana:5,tomas:78,vesper:59,rafi:1,amara:11,dax:3,lyra:39,kit:14,
};
for(const [id,quest] of Object.entries(QUEST_OF)){
 it('unlocks and starts '+quest+' from a fresh campaign',()=>{
  const seed=seeds[id];
  expect(seed).toBeDefined();
  let state=newGame({seed,difficulty:'story',mode:'campaign'});
  const meeting=PACK_CREW[id].recruitEncounterId;
  function play(action:GameAction,optional=false){
   const result=resolve(state,action);
   if(result.error){
    if(optional)return false;
    throw Error(state.nodeId+' '+JSON.stringify(action)+' '+result.error);
   }
   state=result.state;
   return true;
  }
  play({type:'OPENING_DONE'});
  expect(availableStories(state)).not.toContain(quest);
  for(let turn=0;turn<100;turn++){
   if(state.phase==='combat'){
    const fire:GameAction={type:'QUEUE',order:{kind:'fire',target:'hull'}};
    play(fire);
    if(!play(fire,true))play({type:'QUEUE',order:{kind:'brace'}},true);
    play({type:'COMMIT'});
    continue;
   }
   if(state.phase==='encounter'){
    const enc=state.encounter!;
    if(enc.id==='campaign_dock'||enc.done){
     if(enc.id==='campaign_dock'&&id==='rafi'&&!state.crew.some(c=>c.id===id))
      play({type:'BUY',item:'recruit',qty:1});
     play({type:'LEAVE'});
    }else{
     const choices=visibleChoices(state);
     const choice=choices.find(c=>c.id==='fight'||(enc.id===meeting&&c.effects.some(e=>e.kind==='recruit')))
       ??choices.find(c=>c.id==='leave')??choices[0];
     play({type:'CHOOSE',choiceId:choice.id});
    }
    continue;
   }
   const member=state.crew.find(c=>c.id===id);
   if(member?.pendingLevelUps)play({type:'LEVEL_UP',crewId:id,pick:{skill:'navigation'}});
   if(availableStories(state).includes(quest)){
    const choice=currentScene(state,quest).choices.find(c=>!storyChoiceProblem(state,quest,c.id));
    expect(choice).toBeDefined();
    play({type:'STORY_CHOOSE',storyId:quest,choiceId:choice!.id});
    expect(state.stories[quest].picks).toHaveLength(1);
    return;
   }
   if(member&&member.station!=='weapons')play({type:'ASSIGN',crewId:id,station:'weapons'},true);
   if(state.nodeId.endsWith(':exit'))play({type:'NEXT_SECTOR'});
   else{
    const edges=SECTORS[state.sectorId].nodes[state.nodeId].edges;
    const route=edges.find(e=>meeting&&state.campaign!.assigned[e.to]===meeting)??edges[0];
    play({type:'JUMP',to:route.to});
   }
  }
  throw Error('Quest never opened: '+quest);
 });
}
