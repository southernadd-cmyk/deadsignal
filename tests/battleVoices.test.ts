import {expect,it} from 'vitest';
import {newGame} from '../src/engine/game';
import {roundVoice,patrolVoices} from '../src/content/battleVoices';

it('calls a critical crossing once and prioritises the fallen',()=>{
 const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 s.ship.hull=1;
 expect(roundVoice(s,s.ship.hullMax,[])).toContain('frame twisting');
 expect(roundVoice(s,1,[])).toBe('');
 const nia=s.crew.find(c=>c.id==='nia')!;
 nia.status='down';
 nia.hp=0;
 const call=roundVoice(s,s.ship.hullMax,['nia']);
 expect(call).toContain(nia.name+' is down');
 expect(call.startsWith(nia.name+':')).toBe(false);
});

it('remembers the recorded hull and excludes casualties after repairs',()=>{
 const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 const ivo=s.crew.find(c=>c.id==='ivo')!;
 ivo.status='dead';
 ivo.hp=0;
 s.director!.battleReport={key:'patrol',sequence:1,detail:'retreat',hull:1,hullMax:20,hullDamage:9,lostCrewIds:['ivo']};
 const before=structuredClone(s);
 const lines=patrolVoices(s);
 expect(lines[0]).toContain(ivo.name);
 expect(lines[1]).toContain('pumps');
 expect(lines.some(l=>l.startsWith(ivo.name+':'))).toBe(false);
 expect(s).toEqual(before);
});
