import {describe,it,expect} from 'vitest';
import pack from '../content/dead-signal/crew.content02.json' with {type:'json'};
import {CREW_DEFS,STARTING_CREW,makeCrew} from '../src/content/crew';
import {PACK_CREW,PACK_CREW_ORDER} from '../src/content/crewPack';
import {INTRODUCTION,MILESTONE,TALKS,RECRUIT_MEETING,CONVERSATIONS,N03_LINES} from '../src/content/narrativeCrew';
import {STORIES,QUEST_OF,DEBRIEF} from '../src/content/stories';
import {VOICE_LINES} from '../src/content/voice';
import {aapaCrewReaction,aapaCrewBriefing} from '../src/content/aapaCrew';
import {newGame} from '../src/engine/game';

describe('STORY06a character identity and narrative inventory',()=>{
 it('preserves every authored identity, biography, motivation, flaw and speaking direction',()=>{
  expect(pack.crew).toHaveLength(12);
  expect(new Set(pack.crew.map(c=>c.id)).size).toBe(12);
  expect(PACK_CREW_ORDER).toEqual(pack.crew.map(c=>c.id));
  expect(STARTING_CREW).toEqual(pack.crew.filter(c=>c.startingCrew).map(c=>c.id));
  for(const c of pack.crew){
   for(const value of [c.biography,c.motivation,c.flaw,c.voiceDirection])expect(value.trim(),c.id).not.toBe('');
   expect(PACK_CREW[c.id]).toMatchObject({id:c.id,name:c.name,role:c.role,biography:c.biography,motivation:c.motivation,flaw:c.flaw});
   expect(CREW_DEFS[c.id]).toMatchObject({id:c.id,name:c.name,role:c.role,bio:c.biography});
   expect(makeCrew(c.id)).toMatchObject({id:c.id,name:c.name,role:c.role,bio:c.biography});
   expect(QUEST_OF[c.id]).toBe(c.questId);
   expect(STORIES[c.questId].crewIds).toEqual([c.id]);
   expect(STORIES[c.questId].kind).toBe('quest');
   for(const text of Object.values(DEBRIEF[c.id]))expect(text.trim(),c.id).not.toBe('');
  }
 });
 it('keeps introductions, talks, milestones, meetings and pair conversations correctly attributed',()=>{
  for(const id of PACK_CREW_ORDER){
   const categories=[INTRODUCTION[id],...TALKS[id],MILESTONE[id]];
   expect(TALKS[id]).toHaveLength(3);
   for(const lines of categories){
    expect(lines.length,id).toBeGreaterThan(0);
    for(const line of lines){
     expect(line.crew,id).toBe(id);
     expect(line.text.trim(),id).not.toBe('');
    }
   }
  }
  const recruits=PACK_CREW_ORDER.filter(id=>!PACK_CREW[id].startingCrew);
  expect(Object.keys(RECRUIT_MEETING).sort()).toEqual([...recruits].sort());
  for(const id of recruits){
   expect(RECRUIT_MEETING[id].length,id).toBeGreaterThan(0);
   for(const line of RECRUIT_MEETING[id]){
    // A meeting is labelled speech from a recruit not yet aboard.
    expect(line.crew,id).toBeUndefined();
    expect(line.label,id).toBe(PACK_CREW[id].name);
    expect(line.text.trim(),id).not.toBe('');
   }
  }
  expect(CONVERSATIONS).toHaveLength(12);
  for(const c of CONVERSATIONS){
   expect(new Set(c.pair).size,c.id).toBe(2);
   expect(c.pair.every(id=>!!PACK_CREW[id]),c.id).toBe(true);
   expect(new Set(c.lines.map(l=>l.crew)),c.id).toEqual(new Set(c.pair));
   for(const l of c.lines)expect(l.text.trim(),c.id).not.toBe('');
  }
  const pairStories=Object.values(STORIES).filter(s=>s.kind==='pair');
  expect(pairStories).toHaveLength(24);
  for(const s of pairStories){
   expect(new Set(s.crewIds).size,s.id).toBe(2);
   expect(s.crewIds.every(id=>!!PACK_CREW[id]),s.id).toBe(true);
   if(s.prerequisite)expect(STORIES[s.prerequisite].crewIds,s.id).toEqual(s.crewIds);
  }
 });
 it('keeps named situational voice lines distinct and speakers in the roster',()=>{
  expect(N03_LINES).toHaveLength(144);
  const lines=Object.values(VOICE_LINES).flat();
  // Baseline: 84 CONTENT02 status lines, 144 N03, 33 N08.
  expect(lines.length).toBeGreaterThanOrEqual(261);
  expect(new Set(lines.map(l=>l.id)).size).toBe(lines.length);
  for(const line of lines){
   expect(PACK_CREW[line.speaker],line.id).toBeDefined();
   expect(line.text.trim(),line.id).not.toBe('');
  }
 });
 it('guards every AAPA check-in speaker and keeps reads free, including currently unrecruited characters',()=>{
  const reactions=new Set<string>();
  for(const id of PACK_CREW_ORDER){
   const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
   // Synthetic roster fixture to exercise the content, not proof of AAPA recruitment.
   if(!s.crew.some(c=>c.id===id)){
    expect(aapaCrewReaction(s,id)).toBeUndefined();
    s.crew.push(makeCrew(id));
   }
   const snapshot=structuredClone(s),line=aapaCrewReaction(s,id);
   expect(line,id).toBeDefined();
   reactions.add(line!);
   expect(aapaCrewBriefing(s).filter(e=>e.speakerId===id)).toEqual([{speakerId:id,text:PACK_CREW[id].name+': '+line}]);
   expect(s).toEqual(snapshot);
   const c=s.crew.find(m=>m.id===id)!;
   for(const status of ['down','dead'] as const){
    c.status=status;c.hp=0;
    expect(aapaCrewReaction(s,id),id).toBeUndefined();
    expect(aapaCrewBriefing(s).some(e=>e.speakerId===id),id).toBe(false);
   }
  }
  expect(reactions.size).toBe(12);
 });
});
