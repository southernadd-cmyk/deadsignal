import {describe,it,expect} from 'vitest';
import {resolve} from '../src/engine/game';
import {availableOptionalEpisodes,directorProblem,directorTravelChoice} from '../src/engine/storyDirector';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES,aapaMissionLines} from '../src/content/aapaDialogue';
import {wrap,unwrap} from '../src/storage/save';
import {choose,step,suspendedAt} from './fixtures/aapaResume';

const cases=[
 ['04','golden.depart',['lotus.clinic.3'],'lotus.end.1','lotus.completed'],
 ['05','golden.depart',['gift.offer.2'],'gift.end.1','gift.completed'],
 ['08','other.exit',['broken.entry.1','broken.decision.2'],'broken.end.1','broken.completed'],
 ['09','golden.depart',['mine.hail.3','mine.trade.1'],'mine.end.1','mine.completed'],
 ['09','other.exit',['mine.hail.4'],'mine.end.1','mine.completed'],
 ['12','vault.depart',['sirens.signal.3'],'sirens.end.1','sirens.completed'],
] as const;

describe('STORY03c committed optional returns',()=>{
 for(const [episode,scene,choices,id,fact] of cases){
  it('returns '+episode+' to '+scene+' only after commit',()=>{
   const main=suspendedAt(scene);
   const line=AAPA_CHOICE_RESPONSES[id].line;
   const leg=directorTravelChoice(main);
   expect(leg).not.toBeNull();
   expect(availableOptionalEpisodes(main)).toContain(episode);
   expect(aapaMissionLines(scene,main.director!.picks)).not.toContain(line);
   let s=step(main,{type:'DIRECTOR_OPTIONAL',episodeId:episode});
   expect(s.director!.cursor.resume).toBe(scene);
   expect(resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:id}).error).not.toBeNull();
   for(const c of choices)s=choose(s,c);
   expect(aapaMissionLines(s.director!.cursor.node,s.director!.picks)).not.toContain(line);
   const before=wrap(s);
   const end=unwrap(before);expect(end.error).toBeNull();
   const returned=choose(end.state!,id),d=returned.director!;
   expect(d.cursor.node).toBe(scene);expect(d.cursor.resume).toBeNull();
   expect(d.cursor.completed.filter(e=>e===episode)).toHaveLength(1);
   expect(d.facts).toContain(fact);
   expect(d.picks.at(-1)).toEqual({scene:id.slice(0,-2),choice:id,resumeTo:scene});
   expect(returned.nodeId).toBe(s.nodeId);expect(returned.inventory).toEqual(s.inventory);
   expect(returned.stats).toEqual(s.stats);
   expect(directorTravelChoice(returned)).toEqual(leg);
   expect(availableOptionalEpisodes(returned)).not.toContain(episode);
   expect(resolve(returned,{type:'DIRECTOR_CHOOSE',choiceId:id}).error).not.toBeNull();
   const committed=wrap(returned);
   const loaded=unwrap(committed);expect(loaded.error).toBeNull();
   expect(aapaMissionLines(scene,loaded.state!.director!.picks)).toEqual([line,...AAPA_DIALOGUE[scene]]);
   const lines=aapaMissionLines(scene,d.picks);lines.pop();
   expect(aapaMissionLines(scene,d.picks)[0]).toBe(line);
   // wrap() stamps the current time; compare every state field, not a fresh save timestamp.
   expect(returned).toEqual(JSON.parse(committed).state);expect(s).toEqual(JSON.parse(before).state);
   expect(aapaMissionLines('call.berth',d.picks)).toEqual(AAPA_DIALOGUE['call.berth']);
   expect(aapaMissionLines(scene,[...d.picks,{choice:'unmapped-test-choice'}])).toEqual(AAPA_DIALOGUE[scene]);
   const old=structuredClone(returned);delete old.director!.picks.at(-1)!.resumeTo;
   expect(unwrap(wrap(old)).error).toBeNull();
   expect(aapaMissionLines(scene,old.director!.picks)).toEqual(AAPA_DIALOGUE[scene]);
   const bad=structuredClone(d);bad.picks.at(-1)!.resumeTo='call.berth';
   expect(directorProblem(bad)).toBe('Invalid committed resume destination');
  });
 }
});
