import { expect, test } from 'vitest';
import { AAPA_EPISODES } from '../../src/engine/episodeGraph';
import { directorImplementedChoiceIds } from '../../src/engine/storyDirector';
import { AAPA_DIALOGUE, AAPA_CHOICE_RESPONSES, aapaMissionLines } from '../../src/content/aapaDialogue';

test('STORY08i every implemented choice has a response at the authored destination',()=>{
  const {episodes,scenes}=AAPA_EPISODES;
  expect(episodes).toHaveLength(14);
  expect(Object.keys(AAPA_DIALOGUE).sort()).toEqual(scenes.map(s=>s.id).sort());
  const implemented=new Set(directorImplementedChoiceIds());
  expect(Object.keys(AAPA_CHOICE_RESPONSES).sort()).toEqual([...implemented].sort());
  const unavailable:string[]=[];
  for(const scene of scenes){
    const lines=AAPA_DIALOGUE[scene.id];
    // The memorial is reserved. Patrol dialogue arrives as a combat handoff.
    if(!['other.memorial','shores.combat'].includes(scene.id)) expect(lines.length,scene.id).toBeGreaterThan(0);
    for(const line of lines) expect(line.trim()).not.toBe('');
    for(const choice of scene.choices){
      if(!implemented.has(choice.id)){unavailable.push(choice.id);continue;}
      const response=AAPA_CHOICE_RESPONSES[choice.id];
      expect(response.next,choice.id).toBe(choice.next);
      expect(response.line.trim()).not.toBe('');
      if(choice.next==='@ending'||choice.next==='shores.combat') continue;
      const resumeTo=choice.next==='@resume'?'vault.depart':undefined;
      const destination=resumeTo??choice.next;
      const pick={choice:choice.id,scene:scene.id,resumeTo};
      expect(aapaMissionLines(destination,[pick]),choice.id)
        .toEqual([response.line,...AAPA_DIALOGUE[destination]]);
      if(resumeTo) expect(aapaMissionLines(destination,[{choice:choice.id,scene:scene.id}]))
        .toEqual(AAPA_DIALOGUE[destination]);
    }
  }
  expect(unavailable.sort()).toEqual([
    'broken.decision.1','broken.revoke.1','broken.revoke.2','labyrinth.entry.3',
    'other.memorial.1','other.memorial.2','other.memorial.3','other.review.3',
  ]);
});
