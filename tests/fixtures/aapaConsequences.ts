import {newGame} from '../../src/engine/game';
import {directorTravelChoice} from '../../src/engine/storyDirector';
import type {GameState} from '../../src/engine/types';
import {choose,step} from './aapaResume';
import {passengerAboard} from './aapaCrew';

export type EarlierRoute='installed'|'held'|'declined';
function depart(s:GameState):GameState{
 const leg=directorTravelChoice(s);
 if(!leg)throw Error('Departure unavailable at '+s.director?.cursor.node);
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:leg.id});
 s=step(s,{type:'JUMP',to:leg.destination});
 return s.phase==='encounter'?step(s,{type:'LEAVE'}):s;
}
/** Real choices from the start, no staged facts or cursor. */
export function earlierDecisionRoute(route:EarlierRoute){
 let s=route==='installed'?passengerAboard():choose(depart(choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.2')),'ferryman.contact.4');
 s=depart(s);
 s=choose(s,route==='declined'?'golden.offer.3':'golden.offer.1');
 if(route!=='declined')s=choose(s,route==='installed'?'golden.install.1':'golden.install.2');
 s=choose(s,route==='installed'?'golden.contract.1':'golden.contract.2');
 s=depart(s);
 s=choose(choose(choose(s,'labyrinth.entry.4'),'labyrinth.workers.3'),'labyrinth.audit.1');
 const registry=depart(s);
 s=choose(choose(registry,route==='installed'?'other.entry.3':'other.entry.1'),'other.review.2');
 s=depart(s);
 s=choose(s,route==='declined'?'shores.contact.4':'shores.contact.2');
 if(route!=='declined')s=choose(s,route==='installed'?'shores.hearing.1':'shores.hearing.2');
 const arrival=depart(s);
 const report=choose(arrival,'vault.arrival.1');
 const copy=choose(choose(choose(report,'vault.report.3'),'vault.dispatch.2'),'vault.liability.3');
 return {registry,arrival,report,copy};
}
