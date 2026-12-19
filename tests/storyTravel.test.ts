import {describe,it,expect} from 'vitest';
import {newGame,resolve,actionProblem} from '../src/engine/game';
import {freshDirector,directorChoose,directorDepart,directorTravelChoice,availableDirectorChoices,directorArrive} from '../src/engine/storyDirector';
import {AAPA_ROUTE,STORY_TRAVEL_LEGS} from '../src/content/aapaRoute';
import {AAPA_EPISODES,episodeScene} from '../src/engine/episodeGraph';
import {wrap,unwrap,validateState} from '../src/storage/save';
import {previewJump} from '../src/engine/travel';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES,aapaMissionLines,aapaContractTransition} from '../src/content/aapaDialogue';
import {endingPending} from './fixtures/aapaEnding';
const start=()=>{
 const s=newGame({seed:42,difficulty:'standard'});
 s.sectorId=AAPA_ROUTE.id;s.nodeId=AAPA_ROUTE.start;s.visited=[s.nodeId];s.stats.route=[s.nodeId];
 s.director=freshDirector();return directorChoose(s,'call.berth.3').state;
};
describe('SG06B story travel',()=>{
 it('binds every authored travel choice to a real edge and scene',()=>{
  expect(STORY_TRAVEL_LEGS).toHaveLength(7);
  for(const leg of STORY_TRAVEL_LEGS){
   expect(AAPA_ROUTE.nodes[leg.from].edges.some(e=>e.to===leg.to)).toBe(true);
   expect(episodeScene(AAPA_EPISODES,leg.choice.split('.').slice(0,-1).join('.')).choices.find(c=>c.id===leg.choice)?.next).toBe(leg.scene);
  }
 });
 it('requires departure authorisation and charges normal travel exactly once',()=>{
  const s=start(),to='aapa:courier';
  expect(resolve(s,{type:'JUMP',to}).error).not.toBeNull();
  expect(directorTravelChoice(s)?.destination).toBe(to);
  const d=directorDepart(s,'call.depart.1');
  expect(d.nodeId).toBe(s.nodeId);expect(d.inventory).toEqual(s.inventory);
  expect(d.director!.cursor.node).toBe('call.depart');
  expect(validateState(d)).toBeNull();
  const loaded=unwrap(wrap(d)).state!;
  const preview=previewJump(loaded,AAPA_ROUTE.nodes[loaded.nodeId].edges[0]);
  expect(actionProblem(loaded,{type:'JUMP',to})).toBeNull();
  expect(loaded.director!.cursor.node).toBe('call.depart');
  const r=resolve(loaded,{type:'JUMP',to});
  expect(r.error).toBeNull();expect(r.state.inventory.fuel).toBe(s.inventory.fuel-preview.fuel);
  expect(r.state.inventory.supplies).toBe(s.inventory.supplies-preview.supplies);
  expect(r.state.stats.jumps).toBe(1);
  expect(r.state.director!.cursor.node).toBe('ferryman.contact');
  expect(r.state.director!.pendingTravel).toBeUndefined();
  directorArrive(r.state);expect(r.state.director!.picks.filter(p=>p.choice==='call.depart.1')).toHaveLength(1);
  expect(validateState(r.state)).toBeNull();
 });
 it('waits for the dock encounter to be left, including reload',()=>{
  const s=start();s.nodeId='aapa:courier';s.visited.push(s.nodeId);s.stats.route.push(s.nodeId);
  s.director!.cursor.node='ferryman.report';
  const d=directorDepart(s,'ferryman.report.1');
  const r=resolve(d,{type:'JUMP',to:'aapa:supply'});
  expect(r.error).toBeNull();expect(r.state.phase).toBe('encounter');
  expect(r.state.director!.cursor.node).toBe('ferryman.report');
  expect(availableDirectorChoices(r.state)).toEqual([]);
  const loaded=unwrap(wrap(r.state)).state!;
  const leave=resolve(loaded,{type:'LEAVE'});
  expect(leave.error).toBeNull();expect(leave.state.director!.cursor.node).toBe('golden.offer');
  expect(leave.state.director!.facts).toContain('ferryman.completed');
  expect(leave.state.stats.jumps).toBe(1);
 });
 it('never treats pre-existing history or mere position as a fresh arrival',()=>{
  const s=start();
  s.storyHistory.events.push({sequence:1,kind:'travel',subject:'aapa:courier',detail:AAPA_ROUTE.id,turn:0,node:'aapa:courier'});
  const d=directorDepart(s,'call.depart.1');
  d.nodeId='aapa:courier';directorArrive(d);
  expect(d.director!.cursor.node).toBe('call.depart');
  expect(d.director!.pendingTravel).toBeDefined();
 });
 it('all seven committed arrivals present their own response after normal travel and safe stop',()=>{
  const arrived:string[]=[];
  endingPending('isolate_solitary',(before,action,after)=>{
   const current=after.director!,prior=before.director!;
   if(action.type==='DIRECTOR_DEPART'){
    const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===action.choiceId)!;
    expect(after.inventory).toEqual(before.inventory);
    expect(current.picks).toEqual(prior.picks);
    expect(aapaMissionLines(leg.scene,current.picks)).toEqual(AAPA_DIALOGUE[leg.scene]);
   }
   if(action.type==='JUMP'){
    const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===prior.pendingTravel?.choice)!;
    const edge=AAPA_ROUTE.nodes[leg.from].edges.find(e=>e.to===leg.to)!;
    const cost=previewJump(before,edge);
    expect(after.stats.jumps).toBe(before.stats.jumps+1);
    expect(after.inventory.fuel).toBe(before.inventory.fuel-cost.fuel);
    expect(after.inventory.supplies).toBe(before.inventory.supplies-cost.supplies);
    if(after.phase==='encounter'){
     expect(current.picks).toEqual(prior.picks);
     expect(aapaMissionLines(leg.scene,current.picks)).toEqual(AAPA_DIALOGUE[leg.scene]);
    }
   }
   if((action.type==='JUMP'||action.type==='LEAVE')&&prior.pendingTravel&&!current.pendingTravel){
    const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===prior.pendingTravel!.choice)!;
    if(action.type==='LEAVE')expect(after.stats.jumps).toBe(before.stats.jumps);
    expect(after.nodeId).toBe(leg.to);expect(current.cursor.node).toBe(leg.scene);
    expect(current.picks.filter(p=>p.choice===leg.choice)).toHaveLength(1);
    const line=AAPA_CHOICE_RESPONSES[leg.choice].line;
    expect(aapaMissionLines(leg.scene,current.picks)).toEqual([line,...AAPA_DIALOGUE[leg.scene]]);
    const snapshot=structuredClone(after);
    aapaMissionLines(leg.scene,current.picks).pop();
    expect(after).toEqual(snapshot);
    expect(aapaMissionLines(leg.scene,[...current.picks,{choice:'later-choice'}])).toEqual(AAPA_DIALOGUE[leg.scene]);
    arrived.push(leg.choice);
   }
   if(action.type==='DIRECTOR_CONTRACT'){
    expect(aapaContractTransition(before)).toBeUndefined();
    expect(aapaContractTransition(after)).toContain('No outstanding technical-data agreement');
    expect(after.inventory).toEqual(before.inventory);
    const loaded=unwrap(wrap(after)).state!;
    expect(aapaContractTransition(loaded)).toBe(aapaContractTransition(after));
    loaded.director!.facts.push('gift.accepted');
    expect(aapaContractTransition(loaded)).toBeUndefined();
   }
  });
  expect(arrived).toEqual(STORY_TRAVEL_LEGS.map(l=>l.choice));
 });
 it('does not alter normal expedition movement',()=>{
  const s=newGame({seed:42,difficulty:'standard'});
  expect(resolve(s,{type:'JUMP',to:'kestrel'}).error).toBeNull();
 });
});
