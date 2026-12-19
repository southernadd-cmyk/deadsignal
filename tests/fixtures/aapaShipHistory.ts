import type {GameState} from '../../src/engine/types';
import {directorTravelChoice} from '../../src/engine/storyDirector';
import {step,choose} from './aapaResume';
import {engineeringRepaired,engineeringUpgraded} from './aapaEngineering';
import {tradedAtDock} from './aapaTrading';
import {crewAtDock} from './aapaCrew';
function depart(s:GameState):GameState{
 const leg=directorTravelChoice(s);
 if(!leg)throw Error('Departure unavailable at '+s.director?.cursor.node);
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:leg.id});
 s=step(s,{type:'JUMP',to:leg.destination});
 return s.phase==='encounter'?step(s,{type:'LEAVE'}):s;
}
export function shipHistoryRoute(kind:'repair'|'upgrade'|'removed'|'trade'|'recruit'){
 let s=kind==='repair'?engineeringRepaired():kind==='trade'?tradedAtDock():kind==='recruit'?crewAtDock():engineeringUpgraded();
 if(kind==='removed'){
  s=step(s,{type:'REVISIT_DOCK'});
  s=step(s,{type:'REMOVE_ITEM',slot:'upgrade',itemId:'reinforced_hull'});
 }
 if(s.phase==='encounter')s=step(s,{type:'LEAVE'});
 if(kind==='repair'){
  s=depart(choose(s,'ferryman.contact.4'));
  s=choose(choose(s,'golden.offer.3'),'golden.contract.2');
 }
 s=depart(s);
 s=choose(choose(choose(s,'labyrinth.entry.4'),'labyrinth.workers.3'),'labyrinth.audit.3');
 s=depart(s);
 s=depart(choose(choose(s,'other.entry.3'),'other.review.2'));
 s=depart(choose(s,'shores.contact.4'));
 for(const id of ['vault.arrival.1','vault.report.3','vault.dispatch.2','vault.liability.3','vault.copy.3'])s=choose(s,id);
 s=step(s,{type:'DIRECTOR_CONTRACT'});
 const approach=depart(s);
 const decision=choose(choose(choose(approach,'finale.approach.2'),'finale.review.2'),'finale.aid.2');
 const reflection=choose(choose(decision,'finale.decision.2'),'return.report.3');
 return {approach,decision,reflection};
}
