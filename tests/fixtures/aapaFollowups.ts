import type {GameState} from '../../src/engine/types';
import {step} from './aapaResume';
import {brokerGift} from './aapaTrading';
import {crewAtDock} from './aapaCrew';
export function followupArrive(s:GameState):GameState{
 if(s.phase==='encounter')s=step(s,{type:'LEAVE'});
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:'golden.depart.1'});
 return step(s,{type:'JUMP',to:'aapa:maintenance'});
}
export function tradeFollowup(){return followupArrive(brokerGift('gift.offer.2'));}
export function recruitFollowup(){return followupArrive(crewAtDock());}
