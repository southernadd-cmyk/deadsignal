import { describe, expect, it } from 'vitest';
import { newGame, resolve, actionProblem } from '../src/engine/game';
import { narrativeCapabilities, recordNarrativeTransition } from '../src/engine/storyHistory';
import { migrate, validateState, wrap, unwrap } from '../src/storage/save';

describe('SG03 narrative state', () => {
  const start = () => newGame({seed:42,difficulty:'standard'});
  it('records actual travel, not previews or rejected actions', () => {
    const s=start();
    const action={type:'JUMP',to:'kestrel'} as const;
    expect(actionProblem(s,action)).toBeNull();
    expect(s.storyHistory.events).toEqual([]);
    const r=resolve(s,action);
    expect(r.error).toBeNull();
    expect(r.state.storyHistory.events.some(e=>e.kind==='travel'&&e.subject==='kestrel')).toBe(true);
    expect(s.storyHistory.events).toEqual([]);
    const bad=resolve(s,{type:'JUMP',to:'not-a-location'});
    expect(bad.error).not.toBeNull();
    expect(bad.state.storyHistory.events).toEqual([]);
    expect(unwrap(wrap(r.state)).state?.storyHistory).toEqual(r.state.storyHistory);
  });
  it('migrates without fabricating pre-existing history',()=>{
    const s=start();
    s.schemaVersion=13;
    Reflect.deleteProperty(s,'storyHistory');
    const m=migrate(s);
    expect(m.schemaVersion).toBe(15);
    expect(m.storyHistory).toEqual({version:1,origin:'migrated',events:[]});
    expect(validateState(m)).toBeNull();
  });
  it('rejects invalid event sequence',()=>{
    const s=start();
    s.storyHistory.events.push({sequence:2,kind:'travel',subject:s.nodeId,detail:s.sectorId,turn:0,node:s.nodeId});
    expect(validateState(s)).toContain('storyHistory.events');
  });
  it('separates present capabilities from history and returns detached values',()=>{
    const s=start();
    const t=structuredClone(s);
    t.crew[0].status='dead';
    recordNarrativeTransition(s,t,{type:'COMMIT'});
    expect(t.storyHistory.events).toContainEqual(expect.objectContaining({kind:'death',subject:t.crew[0].id}));
    const projection=narrativeCapabilities(t);
    projection.inventory.fuel=0;
    expect(t.inventory.fuel).toBe(s.inventory.fuel);
    expect(projection.crew[0].status).toBe('dead');
  });
  it('does not record planning actions as victories or choices',()=>{
    const s=start(),t=structuredClone(s);
    recordNarrativeTransition(s,t,{type:'QUEUE',order:{kind:'brace'}});
    recordNarrativeTransition(s,t,{type:'UNDO'});
    expect(t.storyHistory.events).toEqual([]);
  });
});
