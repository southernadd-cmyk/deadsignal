import { expect, test } from 'vitest';
import { AAPA_EPISODES } from '../../src/engine/episodeGraph';
import { newGame } from '../../src/engine/game';
import { directorEnterOptional, directorPersistenceProblem, directorChoose, availableDirectorChoices, directorImplementedChoiceIds } from '../../src/engine/storyDirector';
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
    // Patrol dialogue arrives as a combat handoff.
    if(scene.id!=='shores.combat') expect(lines.length,scene.id).toBeGreaterThan(0);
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
  expect(unavailable).toEqual([]);
});

test('STORY09a only the station survey unlocks the marked bypass',()=>{
  const s=newGame({seed:34,difficulty:'standard',mode:'aapa'});
  s.director!.cursor.node='labyrinth.entry';
  s.director!.facts=['evidence.public_bulletin','evidence.broker_trace'];
  expect(directorChoose(s,'labyrinth.entry.3').error).toBeTruthy();
  expect(availableDirectorChoices(s).map(c=>c.id)).toContain('labyrinth.entry.4');

  const before=newGame({seed:34,difficulty:'standard',mode:'aapa'});
  before.director!.cursor.node='golden.offer';
  const acquired=directorChoose(before,'golden.offer.3');
  expect(acquired.error).toBeNull();
  expect(acquired.state.director!.facts).toContain('labyrinth.station_survey');
  // Isolate the route guard from travel and upkeep.
  acquired.state.director!.cursor.node='labyrinth.entry';
  const bypass=directorChoose(acquired.state,'labyrinth.entry.3');
  expect(bypass.error).toBeNull();
  expect(bypass.state.inventory).toEqual(before.inventory);
  const d=bypass.state.director!;
  expect(d.cursor.node).toBe('labyrinth.workers');
  expect(aapaMissionLines(d.cursor.node,d.picks)[0]).toBe(bypass.result);
});

test('STORY09b memorial playback requires a recorded death and honours each speaker’s permission',()=>{
  for(const id of ['ivo','mara','nia']){
    const s=newGame({seed:34,difficulty:'standard',mode:'aapa'});
    s.director!.cursor.node='other.review';
    const crew=s.crew.find(c=>c.id===id)!;
    const death={kind:'death' as const,subject:id,detail:'dead',sequence:1,turn:s.turn,node:s.nodeId};
    s.storyHistory.events.push(death);
    expect(directorChoose(s,'other.review.3').error).toBeTruthy();
    s.storyHistory.events.pop();
    crew.hp=0;
    crew.status='dead';
    expect(directorChoose(s,'other.review.3').error).toBeTruthy();
    s.storyHistory.events.push(death);
    const review=directorChoose(s,'other.review.3');
    expect(review.error).toBeNull();
    const playback=review.state;
    expect(directorPersistenceProblem(playback)).toBeNull();
    for(const choice of ['other.memorial.1','other.memorial.2','other.memorial.3']){
      const outcome=directorChoose(playback,choice);
      if(id==='ivo'&&choice==='other.memorial.2'){
        expect(outcome.error).toBeTruthy();
        continue;
      }
      expect(outcome.error).toBeNull();
      const saved=outcome.state;
      expect(saved.director!.cursor.node).toBe('other.exit');
      expect(saved.crew).toEqual(s.crew);
      expect(saved.director!.picks.at(-1)?.recordingId).toBe(id);
      expect(directorPersistenceProblem(saved)).toBeNull();
      saved.director!.picks.at(-1)!.recordingId='unknown';
      expect(directorPersistenceProblem(saved)).toBeTruthy();
    }
  }
});

test('STORY09c withdrawal happens before trace handling and survives either outcome',()=>{
  const start=newGame({seed:42,difficulty:'story',mode:'aapa'});
  start.director!.cursor.node='other.exit';
  const clinic=directorEnterOptional(start,'08');
  const ready=directorChoose(clinic,'broken.entry.1').state;
  const offline=structuredClone(ready);
  offline.ship.systems.medbay.integrity=0;
  expect(directorChoose(offline,'broken.decision.1').error).toBeTruthy();
  expect(directorChoose(offline,'broken.decision.2').error).toBeNull();
  const stopped=directorChoose(ready,'broken.decision.1').state;
  expect(stopped.director!.picks.at(-1)?.session?.withdrawn).toBe(true);
  expect(directorPersistenceProblem(stopped)).toBeNull();
  expect(directorChoose(stopped,'broken.decision.1').error).toBeTruthy();
  for(const choice of ['broken.revoke.1','broken.revoke.2']){
    const outcome=directorChoose(stopped,choice);
    expect(outcome.error).toBeNull();
    expect(outcome.state.director!.facts.includes('evidence.bounded_test_trace')).toBe(choice==='broken.revoke.1');
    const returned=directorChoose(outcome.state,'broken.end.1').state;
    expect(returned.director!.cursor.node).toBe('other.exit');
    expect(directorPersistenceProblem(returned)).toBeNull();
    delete returned.director!.picks[1].session;
    expect(directorPersistenceProblem(returned)).toBeTruthy();
  }
});
