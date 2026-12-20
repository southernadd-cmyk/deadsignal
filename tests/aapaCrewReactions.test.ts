import {expect,it} from 'vitest';
import {newGame} from '../src/engine/game';
import {crewExchange} from '../src/content/aapaExchanges';
import {pairKey} from '../src/content/stories';
import {choose,step} from './fixtures/aapaResume';

it('distinguishes salvage from reporting the position at the same gateway',()=>{
 const start=choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3');
 const courier=step(step(start,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'}),{type:'JUMP',to:'aapa:courier'});
 expect(crewExchange(choose(courier,'ferryman.contact.3'))[0]).toContain('rack’s secure');
 expect(crewExchange(choose(courier,'ferryman.contact.4'))[0]).toContain('position back twice');
});

// Isolate presentation rules from route unlocks and resource costs.
const cases=[
 ["ferryman.contact.3","ferryman.report","ivo","mara"],
 ["ferryman.contact.4","ferryman.report","mara","nia"],
 ["labyrinth.workers.1","labyrinth.audit","ivo","mara"],
 ["labyrinth.workers.2","labyrinth.audit","mara","ivo"],
 ["labyrinth.workers.3","labyrinth.audit","ivo","mara"],
 ["other.entry.1","other.review","nia","mara"],
 ["other.entry.2","other.review","mara","nia"],
 ["other.entry.3","other.review","nia","mara"],
 ["shores.contact.1","shores.exit","mara","nia"],
 ["shores.contact.4","shores.exit","nia","mara"],
 ["vault.report.1","vault.dispatch","ivo","mara"],
 ["vault.report.2","vault.dispatch","mara","ivo"],
 ["vault.report.3","vault.dispatch","ivo","mara"]
] as const;
for(const [choice,node,a,b] of cases){
 it('reacts to '+choice+' with both speakers present and preserves state',()=>{
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  const d=s.director!;
  d.cursor={...d.cursor,node};
  d.picks=[{choice,scene:choice.slice(0,-2)}];
  const replies=new Set<string>();
  for(const trust of [-1,0,1] as const){
   s.trust[pairKey(a,b)]=trust;
   const before=structuredClone(s);
   const lines=crewExchange(s);
   expect(lines).toHaveLength(2);
   expect(crewExchange(s)).toEqual(lines);
   expect(s).toEqual(before);
   replies.add(lines[1]);
  }
  expect(replies.size).toBe(3);
  const speaker=s.crew.find(c=>c.id===b)!;
  speaker.status='down';
  expect(crewExchange(s)).toEqual([]);
  speaker.status='ok';
  d.picks=[];
  expect(crewExchange(s)).toEqual([]);
 });
}
