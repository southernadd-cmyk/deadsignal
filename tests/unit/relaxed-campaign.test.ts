import { describe, it, expect } from 'vitest';
import { playRun, POLICIES } from '../balance/agent';

describe('Relaxed campaign progression sample',()=>{
  for(const policy of POLICIES){
    it(policy.label+' across three deterministic campaign seeds',()=>{
      const runs=[20000,20001,20002].map(seed=>playRun(policy.id,'relaxed',seed,'campaign'));
      console.info('Relaxed campaign sample',JSON.stringify(runs.map(({seed,outcome,cause,node,sectorsReached,crewDead,steps,combatRounds})=>({seed,outcome,cause,node,sectorsReached,crewDead,steps,combatRounds}))));
      expect(runs.filter(r=>r.outcome==='defeat'||r.crewDead>0)).toEqual([]);
      // A scripted policy timing out is diagnostic, not proof of an engine softlock.
      expect(runs.some(r=>r.outcome==='victory')).toBe(true);
    },60000);
  }
});
