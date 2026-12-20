import {describe,it,expect} from 'vitest';
import {STORIES} from '../src/content/stories';

describe('STORY05h legacy side-story prose inventory',()=>{
 it('every personal and relationship scene has narrative distinct from its response options',()=>{
  let sceneCount=0;
  for(const story of Object.values(STORIES)){
   expect(story.scenes[story.start],story.id).toBeDefined();
   for(const scene of Object.values(story.scenes)){
    sceneCount++;
    const context=story.id+'.'+scene.id;
    const prose=scene.text.trim();
    expect(prose,context).not.toBe('');
    expect(prose.split(/\s+/).length,context).toBeGreaterThan(5);
    for(const choice of scene.choices){
     expect(prose,context).not.toBe(choice.label.trim());
     expect(prose,context).not.toBe(choice.preview.trim());
     expect(choice.result.trim(),context+'.'+choice.id).not.toBe('');
    }
   }
  }
  // Twelve two-scene personal quests plus twenty-four one-scene relationships.
  expect(sceneCount).toBe(48);
 });
});
