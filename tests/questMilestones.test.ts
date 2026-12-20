import {expect,it} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import {storyChoiceProblem} from '../src/engine/stories';
import {makeCrew} from '../src/content/crew';
import {STORIES,QUEST_OF} from '../src/content/stories';
import {MILESTONE} from '../src/content/narrativeCrew';
import {lineText} from '../src/engine/narrative';

// Isolate completion from campaign unlock conditions. Exercise each affordable
// terminal choice with the named protagonist aboard and the scene already open.
for(const [crew,id] of Object.entries(QUEST_OF)){
 it('retains the complete milestone in the result for '+id,()=>{
  const s=newGame({seed:42,difficulty:'story',mode:'campaign'});
  if(!s.crew.some(c=>c.id===crew))s.crew.push(makeCrew(crew));
  const lines=MILESTONE[crew];
  expect(lines.length).toBeGreaterThan(0);
  let checked=0;
  for(const scene of Object.values(STORIES[id].scenes)){
   s.stories[id]={status:'active',sceneId:scene.id,picks:[],result:null,doneAt:null};
   for(const choice of scene.choices){
    if(choice.next||storyChoiceProblem(s,id,choice.id))continue;
    const action={type:'STORY_CHOOSE' as const,storyId:id,choiceId:choice.id};
    const {state,error}=resolve(s,action);
    expect(error).toBeNull();
    const progress=state.stories[id];
    expect(progress.status).toBe('completed');
    expect(progress.result).toContain(choice.result);
    expect(progress.result!.endsWith(lines.map(l=>lineText(state,l)).join('\n\n'))).toBe(true);
    expect(state.narrative.filter(n=>n==='milestone:'+id)).toHaveLength(1);
    expect(resolve(state,action).error).toBeTruthy();
    checked++;
   }
  }
  expect(checked).toBeGreaterThan(0);
 });
}
