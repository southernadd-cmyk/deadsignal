import { expect, test } from 'vitest';
import { AAPA_EPISODES } from '../src/engine/episodeGraph';
import { availableDirectorChoices, directorPersistenceProblem, directorProblem } from '../src/engine/storyDirector';
import { AAPA_CHOICE_RESPONSES, aapaMissionLines } from '../src/content/aapaDialogue';
import { replayRoutes } from './routeAudit';

test('STORY10b every authored choice is committed on a complete route from launch',()=>{
  const outcomes=new Set<string>();
  const seen=replayRoutes(s=>{
    const d=s.director!;
    if(d.cursor.node!=='return.personal'&&d.cursor.node!=='other.memorial')return;
    expect(directorProblem(d)).toBeNull();
    expect(directorPersistenceProblem(s)).toBeNull();
    const last=d.picks.at(-1)!;
    if(last.scene!=='other.memorial')return;
    expect(d.cursor.node).toBe('return.personal');
    expect(last.recordingId).toBe('nia');
    expect(aapaMissionLines(d.cursor.node,d.picks)[0]).toBe(AAPA_CHOICE_RESPONSES[last.choice].line);
    expect(availableDirectorChoices(s).map(c=>c.id)).toEqual(['return.personal.1']);
    outcomes.add(last.choice);
  });
  expect([...outcomes].sort()).toEqual(['other.memorial.1','other.memorial.2','other.memorial.3']);
  const authored=AAPA_EPISODES.scenes.flatMap(s=>s.choices.map(c=>c.id));
  expect(authored).toHaveLength(124);
  expect([...seen].sort()).toEqual(authored.sort());
},30000);
