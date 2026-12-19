import {choose,step,suspendedAt} from './aapaResume';

/** Real director-bound patrol, reached through the public campaign reducer. */
export function tacticalFight(){
 let s=suspendedAt('other.exit');
 s=step(step(s,{type:'DIRECTOR_DEPART',choiceId:'other.exit.1'}),{type:'JUMP',to:'aapa:crossing'});
 return choose(s,'shores.contact.3');
}
export function tacticalRoundTwo(){
 let s=tacticalFight();
 // Deterministic safe first round; real commit still generates the report.
 s.combat!.intent={...s.combat!.intent,kind:'recharge',name:'Recharge',amount:1};
 s=step(s,{type:'QUEUE',order:{kind:'brace'}});
 return step(s,{type:'COMMIT'});
}
