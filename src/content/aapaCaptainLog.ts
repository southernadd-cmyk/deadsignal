import type {GameState} from '../engine/types';
import {AAPA_EPISODES,episodeScene} from '../engine/episodeGraph';
import {directorTravelChoice} from '../engine/storyDirector';
import {AAPA_ROUTE,STORY_TRAVEL_LEGS} from './aapaRoute';
import {captainPriorities} from './captainBrief';

/** A current, read-only captain's log. No hypothetical decisions, no NPC speech,
 * no inferred rescue or repair. All values come from the actual expedition. */
export function aapaCaptainLog(s:GameState):string[]{
 const d=s.director,node=AAPA_ROUTE.nodes[s.nodeId];
 if(!d||s.sectorId!==AAPA_ROUTE.id||s.phase!=='bridge'||!node)return [];
 const episode=AAPA_EPISODES.episodes.find(e=>e.id===episodeScene(AAPA_EPISODES,d.cursor.node).episode)!;
 const lines=[
  'Captain’s log, jump '+s.stats.jumps+'. '+s.ship.name+' is at '+node.name+'.',
  'Current mission: '+episode.title+'.'
 ];
 const pending=STORY_TRAVEL_LEGS.find(l=>l.choice===d.pendingTravel?.choice);
 const next=directorTravelChoice(s);
 if(pending&&s.nodeId===pending.from)lines.push('Departure authorised for '+AAPA_ROUTE.nodes[pending.to].name+'. The jump has not been made.');
 else if(pending&&s.nodeId===pending.to)lines.push('The ship is at '+node.name+'. The mission arrival is awaiting a safe stop.');
 else if(d.cursor.resume){
  const suspended=AAPA_EPISODES.episodes.find(e=>e.id===episodeScene(AAPA_EPISODES,d.cursor.resume!).episode)!;
  lines.push('The main mission, '+suspended.title+', is suspended until this encounter is concluded.');
 }else if(next)lines.push('Next planned stop: '+AAPA_ROUTE.nodes[next.destination].name+'. Departure has not been authorised.');
 else lines.push('The mission computer holds the current transmission and available decisions.');
 lines.push(...captainPriorities(s));
 // Both the committed director pick and its history event must exist.
 // Use the actual displayed choice label, never an authored outcome or preview.
 const pick=[...d.picks].reverse().find(p=>s.storyHistory.events.some(e=>
  e.kind==='choice'&&e.subject===p.scene&&e.detail===p.choice));
 const selected=pick&&AAPA_EPISODES.scenes.find(scene=>scene.id===pick.scene)?.choices.find(c=>c.id===pick.choice);
 if(selected)lines.push('Last recorded decision: '+selected.label+(/[.!?]$/.test(selected.label)?'':'.'));
 const latest=s.log.at(-1);
 if(latest)lines.push('Latest recorded event: '+latest.text);
 lines.push('Ship condition: Hull '+s.ship.hull+' of '+s.ship.hullMax+'. Oxygen '+s.ship.oxygen+' of '+s.ship.oxygenMax+'.');
 lines.push('Stores: '+s.inventory.fuel+' fuel, '+s.inventory.supplies+' supplies, '+s.inventory.parts+' spare parts.');
 const ready=s.crew.filter(c=>c.status==='ok').length,down=s.crew.filter(c=>c.status==='down').length,dead=s.crew.filter(c=>c.status==='dead').length;
 lines.push('Crew report: '+ready+' conscious, '+down+' incapacitated, '+dead+' lost.');
 return lines;
}
