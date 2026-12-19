import {newGame} from '../../src/engine/game';
import {choose,step,suspendedAt} from './aapaResume';

/** Seed unavailable crew conditions, not supposed historical casualties. */
export function unavailableCrew(){
 const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 const ivo=s.crew.find(c=>c.id==='ivo')!,nia=s.crew.find(c=>c.id==='nia')!;
 ivo.status='down';ivo.hp=0;ivo.station=null;
 nia.status='dead';nia.hp=0;nia.station=null;
 return s;
}
export function crewAtDock(){
 let s=step(suspendedAt('golden.depart'),{type:'REVISIT_DOCK'});
 s=step(s,{type:'BUY',item:'recruit'});
 s=step(s,{type:'ASSIGN',crewId:'sana',station:'shields'});
 // Isolate fatigue to test a real rest order.
 s.crew.find(c=>c.id==='mara')!.fatigue=4;
 return step(s,{type:'REST',crewId:'mara'});
}
export function passengerAboard(){
 let s=choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3');
 s=step(step(s,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'}),{type:'JUMP',to:'aapa:courier'});
 return choose(choose(s,'ferryman.contact.1'),'ferryman.passenger.2');
}
function patrolFight(){
 let s=suspendedAt('other.exit');
 if(s.crew.find(c=>c.id==='nia')!.fatigue>0)s=step(s,{type:'REST',crewId:'nia'});
 s=step(step(s,{type:'DIRECTOR_DEPART',choiceId:'other.exit.1'}),{type:'JUMP',to:'aapa:crossing'});
 return choose(s,'shores.contact.3');
}
export function patrolRetreated(){
 let s=patrolFight();
 // Normal retreat reducer with deterministic non-damaging intent.
 s.combat!.intent={...s.combat!.intent,kind:'recharge',name:'Recharge',amount:1};
 s=step(s,{type:'QUEUE',order:{kind:'retreat',to:'aapa:vault'}});
 return step(s,{type:'COMMIT'});
}

export function patrolVictory(){
 let s=patrolFight();
 // Actual fire/commit against a weakened patrol, not a fabricated outcome.
 s.combat!.enemy.hull=1;s.combat!.enemy.shield=0;
 s.combat!.intent={...s.combat!.intent,kind:'recharge',name:'Recharge',amount:1};
 return step(step(s,{type:'QUEUE',order:{kind:'fire',target:'hull'}}),{type:'COMMIT'});
}
