import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { checkDefeat, killCrew } from '../../src/engine/core';
import { wrap, unwrap } from '../../src/storage/save';
import type { GameEvent } from '../../src/engine/types';

describe('Relaxed recovery',()=>{
  it('recovers hull and incapacitated crew without ending the expedition',()=>{
    const s=newGame({seed:42,difficulty:'relaxed'});
    const events:GameEvent[]=[];
    s.ship.hull=0;
    for(const c of s.crew){c.status='down';c.hp=0;}
    expect(checkDefeat(s,events)).toBe(false);
    expect(s.ship.hull).toBeGreaterThan(0);
    expect(s.crew.every(c=>c.hp>0&&c.status==='ok')).toBe(true);
    expect(s.result).toBeNull();
    expect(unwrap(wrap(s)).state?.difficulty).toBe('relaxed');
  });
  it('provides emergency treatment instead of permanent loss',()=>{
    const s=newGame({seed:42,difficulty:'relaxed'});
    const c=s.crew[0];c.status='down';c.hp=0;
    killCrew(s,[],c,'untreated');
    expect(c.status).toBe('ok');expect(c.hp).toBeGreaterThan(0);
  });
  it('allows repeated no-parts field repairs at the same stop',()=>{
    let s=newGame({seed:42,difficulty:'relaxed'});
    s.inventory.parts=0;s.ship.systems.weapons.integrity=0;s.ship.systems.weapons.power=0;
    for(let i=0;i<3;i++){
      const result=resolve(s,{type:'REPAIR',system:'weapons'});
      expect(result.error).toBeNull();
      s=result.state;
    }
    expect(s.ship.systems.weapons.integrity).toBe(3);
    expect(s.inventory.parts).toBe(0);
    expect(unwrap(wrap(s)).error).toBeNull();
  });
  it('still ends Standard runs normally',()=>{
    const s=newGame({seed:42,difficulty:'standard'});
    s.ship.hull=0;
    expect(checkDefeat(s,[])).toBe(true);
    expect(s.result?.outcome).toBe('defeat');
  });
  it('supplies fuel on the bridge after an ordinary action',()=>{
    const s=newGame({seed:42,difficulty:'relaxed'});
    s.inventory.fuel=0;s.towUsed=true;
    const c=s.crew.find(c=>c.station!==null)!;
    const next=resolve(s,{type:'ASSIGN',crewId:c.id,station:null});
    expect(next.error).toBeNull();
    expect(next.state.inventory.fuel).toBeGreaterThan(0);
    expect(next.state.phase).toBe('bridge');
  });
});
