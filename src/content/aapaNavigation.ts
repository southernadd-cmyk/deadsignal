import type {GameState} from '../engine/types';
import {directorTravelChoice} from '../engine/storyDirector';
import {AAPA_ROUTE,STORY_TRAVEL_LEGS} from './aapaRoute';

function applicable(s:GameState):boolean{
 return !!s.director&&s.sectorId===AAPA_ROUTE.id&&!!AAPA_ROUTE.nodes[s.nodeId]&&
  (s.phase==='bridge'||s.phase==='encounter');
}

/** Distinguish geography, permission, and a completed jump. Authorisation alone
 * does not mean the engine can jump: normal navigation checks remain authoritative. */
export function aapaCourseStatus(s:GameState):string|undefined{
 if(!applicable(s))return undefined;
 const d=s.director!,node=AAPA_ROUTE.nodes[s.nodeId];
 const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===d.pendingTravel?.choice);
 if(leg&&node.id===leg.from)return 'Course authorised: '+AAPA_ROUTE.nodes[leg.to].name+'. Awaiting jump order; normal ship checks apply.';
 if(leg&&node.id===leg.to)return 'Arrival recorded at '+node.name+'. Mission arrival awaits a safe stop.';
 if(d.cursor.resume)return 'Onward course on hold while the optional encounter is active.';
 const ready=directorTravelChoice(s);
 if(ready)return 'Next course: '+AAPA_ROUTE.nodes[ready.destination].name+'. Authorise departure on the mission computer.';
 const edge=node.edges[0];
 return edge?'Course to '+AAPA_ROUTE.nodes[edge.to].name+' not authorised. Complete the current mission and resolve ship alerts.':'No onward jump route from this location.';
}

/** Recorded travel events are authoritative. Never synthesise a sequence of
 * arrivals from planned routes, choice previews, or a migrated save's position. */
export function aapaTravelLog(s:GameState):string[]{
 const course=aapaCourseStatus(s);
 if(!course)return [];
 const lines=['Navigation log: '+s.stats.jumps+' jumps. Current position: '+AAPA_ROUTE.nodes[s.nodeId].name+'.',course];
 if(s.storyHistory.origin==='migrated')lines.push('Older travel records may be unavailable. Only recorded arrivals are listed.');
 else if(s.visited[0]===AAPA_ROUTE.start)lines.push('Expedition start: '+AAPA_ROUTE.nodes[AAPA_ROUTE.start].name+'. '+AAPA_ROUTE.nodes[AAPA_ROUTE.start].scan);
 const arrivals=s.storyHistory.events.filter(e=>e.kind==='travel'&&e.detail===AAPA_ROUTE.id&&e.node===e.subject&&!!AAPA_ROUTE.nodes[e.subject]);
 if(!arrivals.length)lines.push('No arrivals recorded yet.');
 for(const event of arrivals){
  const node=AAPA_ROUTE.nodes[event.subject];
  lines.push('Arrival, expedition turn '+event.turn+': '+node.name+'. Location context: '+node.scan);
 }
 return lines;
}
