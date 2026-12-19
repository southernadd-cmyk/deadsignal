import {newGame} from '../../src/engine/game';
import {choose,step,suspendedAt} from './aapaResume';

/** Isolated fire fixture before a real authorised jump; damage and responses are
 * resolved by the normal travel, hazard and repair reducers. */
export function engineeringDamage(){
 let s=choose(newGame({seed:42,difficulty:'story',mode:'aapa'}),'call.berth.3');
 s=step(s,{type:'DIRECTOR_DEPART',choiceId:'call.depart.1'});
 s.ship.fires=['cargo'];
 return step(s,{type:'JUMP',to:'aapa:courier'});
}
export function engineeringRepaired(){
 return step(step(engineeringDamage(),{type:'CONTROL_HAZARD',system:'cargo',hazard:'fire'}),{type:'REPAIR',system:'cargo'});
}
export function engineeringUpgraded(){
 let s=step(suspendedAt('golden.depart'),{type:'REVISIT_DOCK'});
 // Hold and hull condition fixture; the dock repair and upgrade installation
 // themselves use committed public actions.
 s.equipment.cargo.reinforced_hull=1;s.ship.hull-=2;
 s=step(s,{type:'BUY',item:'hull',qty:2});
 s=step(s,{type:'INSTALL_ITEM',itemId:'reinforced_hull'});
 return step(s,{type:'LEAVE'});
}
