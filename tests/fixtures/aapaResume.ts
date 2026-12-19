import { newGame,resolve } from '../../src/engine/game';
import { directorTravelChoice } from '../../src/engine/storyDirector';
import { validateState } from '../../src/storage/save';
import type { GameAction,GameState } from '../../src/engine/types';

export function step(s:GameState,a:GameAction):GameState{
 const r=resolve(s,a);
 if(r.error)throw Error(JSON.stringify(a)+' at '+s.director?.cursor.node+': '+r.error);
 const error=validateState(r.state);
 if(error)throw Error('Invalid reducer fixture: '+error);
 return r.state;
}
export function choose(s:GameState,choiceId:string):GameState{
 return step(s,{type:'DIRECTOR_CHOOSE',choiceId});
}
function depart(s:GameState):GameState{
 const leg=directorTravelChoice(s);
 if(!leg)throw Error('Departure unavailable at '+s.director?.cursor.node);
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:leg.id});
 s=step(s,{type:'JUMP',to:leg.destination});
 if(s.phase==='encounter')s=step(s,{type:'LEAVE'});
 return s;
}
export function suspendedAt(scene:string):GameState{
 let s=newGame({seed:42,difficulty:'story',mode:'aapa'});
 s=depart(choose(s,'call.berth.3'));
 s=depart(choose(s,'ferryman.contact.4'));
 s=choose(choose(s,'golden.offer.3'),'golden.contract.2');
 if(scene==='golden.depart')return s;
 s=depart(s);
 for(const id of ['labyrinth.entry.4','labyrinth.workers.3','labyrinth.audit.3'])s=choose(s,id);
 s=depart(s);
 s=choose(choose(s,'other.entry.3'),'other.review.2');
 if(scene==='other.exit')return s;
 s=depart(s);
 s=depart(choose(s,'shores.contact.4'));
 for(const id of ['vault.arrival.1','vault.report.3','vault.dispatch.2','vault.liability.3','vault.copy.3'])s=choose(s,id);
 s=step(s,{type:'DIRECTOR_CONTRACT'});
 if(scene!=='vault.depart'||s.director?.cursor.node!==scene)throw Error('Bad resume fixture '+scene);
 return s;
}
