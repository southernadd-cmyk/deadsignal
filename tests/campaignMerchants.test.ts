import {expect,it} from 'vitest';
import {newGame} from '../src/engine/game';
import {assignPools} from '../src/engine/campaign';
import {PACK_ENCOUNTERS} from '../src/content/packEncounters';

it('offers every CONTENT01 merchant on fresh campaign hails without rerolling saved assignments',()=>{
 const traders=Object.values(PACK_ENCOUNTERS).filter(e=>e.pack==='c01'&&e.category==='merchant');
 expect(traders).toHaveLength(10);
 const seen=new Set<string>();
 for(let seed=1;seed<=512;seed++){
  const s=newGame({seed,difficulty:'story',mode:'campaign'});
  const assigned={...s.campaign!.assigned};
  seen.add(assigned['the_drift:branch_d']);
  assignPools(s,s.sectorId);
  expect(s.campaign!.assigned).toEqual(assigned);
 }
 for(const trader of traders)expect(seen.has(trader.id),trader.title).toBe(true);
});
