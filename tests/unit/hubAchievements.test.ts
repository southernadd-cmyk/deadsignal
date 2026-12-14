import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/engine/game';
import type { GameState, GameAction } from '../../src/engine/types';
import { achievementSignals } from '../../src/ui/hub-achievements';

const initial = () => newGame({seed: 123, difficulty:'relaxed', mode:'aapa'});
const choice: GameAction = {type:'CHOOSE',choiceId:'test'};
const ids = (a: GameState,b: GameState,act: GameAction=choice) => achievementSignals(a,b,act).map(x=>x.type==='hub-achievement-unlocked'?x.achievementId:x.eventId);
describe('hub achievements from committed expedition transitions',()=>{
  it('does not count a menu visit, unchanged state, or tutorial',()=>{
    const a=initial();
    expect(ids(a,structuredClone(a))).toEqual([]);
    const b=structuredClone(a); b.tutorial=true; b.nodeId='another';
    expect(ids(a,b)).toEqual([]);
  });
  it('counts unique sector and node identities on arrival',()=>{
    const a=initial(), b=structuredClone(a); b.nodeId='another';
    const signals=achievementSignals(a,b,{type:'JUMP',to:b.nodeId});
    expect(signals).toEqual([{type:'hub-achievement-progress',eventId:'location-visited',occurrenceId:JSON.stringify([b.sectorId,b.nodeId])}]);
    expect(achievementSignals(a,b,{type:'JUMP',to:b.nodeId})).toEqual(signals);
  });
  it('awards completed encounters but not unfinished choices',()=>{
    const a=initial();
    a.encounter={id:'test',sceneId:'start',rolls:{},revealed:[],resultText:null,done:false,bought:{}};
    const b=structuredClone(a); b.encounter!.done=true;
    expect(ids(a,b)).toEqual(['first-contact']);
    expect(ids(b,b)).toEqual([]);
  });
  it('recognises a completed authored episode',()=>{
    const a=initial(), b=structuredClone(a);
    b.director!.cursor.completed.push('test-episode');
    expect(ids(a,b,{type:'DIRECTOR_CHOOSE',choiceId:'test'})).toEqual(['first-contact']);
  });
  it('awards a surviving combat resolution but never a defeat',()=>{
    const a=initial(); a.combat={} as NonNullable<GameState['combat']>;
    const b=structuredClone(a); b.combat=null; b.stats.retreats++;
    expect(ids(a,b,{type:'COMMIT'})).toEqual(['first-contact','survivor']);
    b.result={outcome:'defeat',ending:null,cause:'hull',title:'Lost',text:''};
    expect(ids(a,b,{type:'COMMIT'})).toEqual([]);
  });
  it('awards a successful expedition once at the terminal transition',()=>{
    const a=initial(),b=structuredClone(a); b.result={outcome:'victory',ending:null,cause:null,title:'Complete',text:''}; b.phase='ended';
    expect(ids(a,b)).toEqual(['mission-complete']);
    expect(ids(b,b)).toEqual([]);
  });
});
