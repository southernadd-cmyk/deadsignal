import { describe, expect, it } from 'vitest';
import { newGame, resolve, actionProblem } from '../src/engine/game';
import { dispatchNarrative, readyOpportunities, consumeOpportunity, predicateMet } from '../src/engine/storyDispatch';
import { wrap, unwrap, migrate, validateState } from '../src/storage/save';
import type { GameState } from '../src/engine/types';
import type { HistoryKind } from '../src/engine/storyHistory';
import { MODULES } from '../src/content/equipment';

const start=()=>newGame({seed:42,difficulty:'standard'});
function event(s:GameState,kind:HistoryKind,subject:string,detail:string){
  s.storyHistory.events.push({sequence:s.storyHistory.events.length+1,kind,subject,detail,turn:s.turn,node:s.nodeId});
}
describe('SG04 deferred narrative opportunities',()=>{
  it('waits for a future jump and safe bridge, including reload',()=>{
    const s=start();
    event(s,'trade','parts','buy:1');
    dispatchNarrative(s);
    expect(s.storyDispatch.opportunities[0].status).toBe('pending');
    expect(readyOpportunities(s)).toEqual([]);
    const reloaded=unwrap(wrap(s)).state!;
    expect(reloaded).not.toBeNull();
    reloaded.stats.jumps++;
    reloaded.ship.fires.push('bridge');
    dispatchNarrative(reloaded);
    expect(readyOpportunities(reloaded)).toEqual([]);
    reloaded.ship.fires=[];
    dispatchNarrative(reloaded);
    expect(readyOpportunities(reloaded)).toHaveLength(1);
    dispatchNarrative(reloaded);
    expect(readyOpportunities(reloaded)).toHaveLength(1);
    expect(consumeOpportunity(reloaded,1,[{kind:'resource',resource:'parts',minimum:999}])).toBe(false);
    expect(consumeOpportunity(reloaded,1)).toBe(true);
    expect(consumeOpportunity(reloaded,1)).toBe(false);
    expect(readyOpportunities(unwrap(wrap(reloaded)).state!)).toEqual([]);
  });
  it('rechecks current crew and equipment independently of history',()=>{
    const s=start(), c=s.crew[0];
    c.skills.engineering=3;
    c.fatigue=0;
    expect(predicateMet(s,{kind:'skill',skill:'engineering',minimum:3})).toBe(true);
    c.status='down';
    for(const other of s.crew.slice(1))other.skills.engineering=0;
    expect(predicateMet(s,{kind:'skill',skill:'engineering',minimum:3})).toBe(false);
    const module=Object.values(MODULES)[0];
    event(s,'installation',module.id,'installed');
    expect(predicateMet(s,{kind:'history',event:'installation',subject:module.id,detail:'installed'})).toBe(true);
    expect(predicateMet(s,{kind:'module',id:module.id})).toBe(false);
    s.equipment.utility=module.id;
    const params=module.effect.params;
    const host=s.ship.systems[params.system as keyof typeof s.ship.systems];
    host.integrity=3;
    if(params.powerSystem!==null)s.ship.systems[params.powerSystem as keyof typeof s.ship.systems].power=params.power;
    expect(predicateMet(s,{kind:'module',id:module.id})).toBe(true);
    host.integrity=0;
    expect(predicateMet(s,{kind:'module',id:module.id})).toBe(false);
  });
  it('does not turn battle outcomes into rescue credit or create post-defeat stories',()=>{
    const s=start();
    event(s,'battle','fight','victory');
    event(s,'battle','other','defeat:hull');
    dispatchNarrative(s);
    expect(readyOpportunities(s).map(x=>x.kind)).toEqual(['battle_debrief']);
    expect(predicateMet(s,{kind:'storyFlag',id:'rescued'})).toBe(false);
  });
  it('does not replay schema 14 history or duplicate opportunities',()=>{
    const s=start();
    event(s,'death',s.crew[0].id,'dead');
    s.schemaVersion=14;
    Reflect.deleteProperty(s,'storyDispatch');
    migrate(s);
    dispatchNarrative(s);
    expect(s.storyDispatch.cursor).toBe(1);
    expect(s.storyDispatch.opportunities).toEqual([]);
    event(s,'trade','fuel','buy:1');
    dispatchNarrative(s);
    s.storyDispatch.opportunities.push({...s.storyDispatch.opportunities[0]});
    expect(validateState(s)).toContain('duplicate source event');
  });
  it('does not change the original on preview or rejected actions',()=>{
    const s=start();
    expect(actionProblem(s,{type:'JUMP',to:'kestrel'})).toBeNull();
    expect(s.storyDispatch.cursor).toBe(0);
    const r=resolve(s,{type:'JUMP',to:'invalid'});
    expect(r.error).not.toBeNull();
    expect(r.state.storyDispatch.cursor).toBe(0);
    const ok=resolve(s,{type:'JUMP',to:'kestrel'});
    expect(ok.error).toBeNull();
    expect(ok.state.storyDispatch.cursor).toBe(ok.state.storyHistory.events.length);
  });
});
