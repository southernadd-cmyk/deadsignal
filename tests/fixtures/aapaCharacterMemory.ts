import {directorTravelChoice} from '../../src/engine/storyDirector';
import type {GameState} from '../../src/engine/types';
import {choose,step,suspendedAt} from './aapaResume';
import {brokerGift} from './aapaTrading';
import {endingPending,type EndingId} from './aapaEnding';

export function memorySnapshots(ending:EndingId,opening?:'call.berth.1'|'call.berth.2'|'call.berth.3'){
 const scenes:Record<string,GameState>={};
 endingPending(ending,(_before,_action,after)=>{if(after.phase==='bridge')scenes[after.director!.cursor.node]=after;},opening);
 return scenes;
}
function depart(s:GameState):GameState{
 const leg=directorTravelChoice(s);
 if(!leg)throw Error('Departure unavailable at '+s.director?.cursor.node);
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:leg.id});
 s=step(s,{type:'JUMP',to:leg.destination});
 return s.phase==='encounter'?step(s,{type:'LEAVE'}):s;
}
function registryFromDock(s:GameState):GameState{
 s=depart(s);
 s=choose(choose(choose(s,'labyrinth.entry.4'),'labyrinth.workers.3'),'labyrinth.audit.3');
 return depart(s);
}
export function clinicMemory(kind:'care'|'compare'|'leave'|'skip'){
 let s=suspendedAt('golden.depart');
 if(kind!=='skip'){
  s=step(s,{type:'DIRECTOR_OPTIONAL',episodeId:'04'});
  s=choose(s,kind==='care'?'lotus.clinic.1':kind==='compare'?'lotus.clinic.2':'lotus.clinic.3');
  if(kind==='compare')s=choose(s,'lotus.compare.2');
  if(kind!=='leave')s=choose(s,'lotus.witness.2');
  s=choose(s,'lotus.end.1');
 }
 return registryFromDock(s);
}
export function brokerMemory(choice:'gift.offer.1'|'gift.offer.2'|'gift.offer.3',copy:'vault.copy.1'|'vault.copy.3'='vault.copy.3'){
 let s=registryFromDock(brokerGift(choice));
 s=depart(choose(choose(s,'other.entry.3'),'other.review.2'));
 s=depart(choose(s,'shores.contact.4'));
 for(const id of ['vault.arrival.1','vault.report.3','vault.dispatch.2','vault.liability.3',copy])s=choose(s,id);
 return step(s,{type:'DIRECTOR_CONTRACT'});
}
