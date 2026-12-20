import {describe,it,expect} from 'vitest';
import pack from '../content/dead-signal/crew.content02.json' with {type:'json'};
import {PACK_CREW,PACK_CREW_ORDER} from '../src/content/crewPack';
import {makeCrew} from '../src/content/crew';
import {newGame} from '../src/engine/game';
import {aapaCrewReaction} from '../src/content/aapaCrew';

describe('STORY06b distinct crew voices',()=>{
 it('preserves authored voice guidance',()=>{
  for(const c of pack.crew)expect(PACK_CREW[c.id].voiceDirection).toBe(c.voiceDirection);
 });
 it('distinguishes every conscious speaker under fatigue and injury without changing state',()=>{
  const tired=new Set<string>(),hurt=new Set<string>();
  for(const id of PACK_CREW_ORDER){
   const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
   if(!s.crew.some(c=>c.id===id))s.crew.push(makeCrew(id));
   const c=s.crew.find(c=>c.id===id)!;
   c.fatigue=4;
   const snapshot=structuredClone(s);
   const line=aapaCrewReaction(s,id)!;
   expect(line).toMatch(/rest|sleep|tired/i);
   tired.add(line);
   expect(s).toEqual(snapshot);
   c.fatigue=0;c.hp=1;
   const injury=aapaCrewReaction(s,id)!;
   expect(injury).toMatch(/injur|treat|patch|hurt/i);
   hurt.add(injury);
   c.status='down';c.hp=0;
   expect(aapaCrewReaction(s,id)).toBeUndefined();
  }
  expect(tired.size).toBe(12);
  expect(hurt.size).toBe(12);
 });
});
