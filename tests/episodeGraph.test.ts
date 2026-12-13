import {describe,it,expect} from 'vitest';
import {AAPA_EPISODES as p,auditEpisodePack,initialEpisodeCursor,advanceEpisode,enterOptionalEpisode,resolveEpisodeRoute} from '../src/engine/episodeGraph';
describe('SG05 episode graph',()=>{
 it('preserves all authored scenes and choices',()=>{
  expect(auditEpisodePack(p)).toEqual([]);
  expect(p.episodes).toHaveLength(14);
  expect(p.scenes).toHaveLength(62);
  expect(p.scenes.flatMap(s=>s.choices)).toHaveLength(124);
  expect(p.scenes.filter(s=>s.ending)).toHaveLength(5);
 });
 it('requires explicit adapter success without mutating cursor',()=>{
  const c=initialEpisodeCursor(p);
  expect(()=>advanceEpisode(p,c,'call.berth.1',()=>false)).toThrow();
  expect(c.node).toBe('call.berth');
  expect(advanceEpisode(p,c,'call.berth.1',()=>true).node).toBe('call.depart');
 });
 it('returns from optional episode once',()=>{
  const c={node:'golden.depart',resume:null,completed:[]};
  let n=enterOptionalEpisode(p,c,'04');
  n=advanceEpisode(p,n,'lotus.clinic.3',()=>true);
  n=advanceEpisode(p,n,'lotus.end.1',()=>true);
  expect(n.node).toBe(c.node);expect(n.resume).toBeNull();
  expect(()=>enterOptionalEpisode(p,n,'04')).toThrow();
 });
 it('requires explicit observed combat and terminal outcomes',()=>{
  const c={node:'shores.combat',resume:null,completed:[]};
  expect(()=>resolveEpisodeRoute(p,c,'gift_open')).toThrow();
  expect(resolveEpisodeRoute(p,c,'retreat').node).toBe('shores.retreat');
  const end={...c,node:'return.personal'};
  expect(()=>advanceEpisode(p,end,'return.personal.1',()=>true)).toThrow();
  expect(advanceEpisode(p,end,'return.personal.1',()=>true,'isolate_solitary').node).toBe('return.isolate_solitary');
 });
});
