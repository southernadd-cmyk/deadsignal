import {actionProblem} from '../../src/engine/game';
import {dockStock} from '../../src/engine/equipment';
import {choose,step,suspendedAt} from './aapaResume';
import type {GameState} from '../../src/engine/types';

export function availableHardware(s:GameState):string{
 const id=Object.keys(dockStock(s)).find(itemId=>!actionProblem(s,{type:'BUY_ITEM',itemId}));
 if(!id)throw Error('Fixture has no available hardware');
 return id;
}
export function tradedAtDock(){
 let s=step(suspendedAt('golden.depart'),{type:'REVISIT_DOCK'});
 // Isolate available spending money and initial hull deficit, not transaction effects.
 s.inventory.scrap=40;s.ship.hull-=2;
 // The generic stock pack has no AAPA sector entries. Seed available stock
 // to exercise the existing equipment transaction and cancellation paths.
 s.equipment.stock[s.nodeId]={pulse_laser:2};
 s=step(s,{type:'BUY',item:'parts',qty:1});
 s=step(s,{type:'SELL',item:'parts'});
 s=step(s,{type:'BUY',item:'hull',qty:2});
 const id=availableHardware(s);
 s=step(s,{type:'BUY_ITEM',itemId:id});
 return step(s,{type:'SELL_ITEM',itemId:id});
}
export function brokerGift(choice:'gift.offer.1'|'gift.offer.2'|'gift.offer.3'){
 let s=step(suspendedAt('golden.depart'),{type:'DIRECTOR_OPTIONAL',episodeId:'05'});
 s=choose(s,choice);
 if(choice==='gift.offer.1')s=choose(s,'gift.delivery.1');
 return choose(s,'gift.end.1');
}
