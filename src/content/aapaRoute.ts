/** Original adaptation geography, distinct from legacy campaign and SCP canon.
 * Dormant until a dedicated new-game mode is enabled. All journeys use normal jump upkeep. */
import type { Sector, SectorNode } from './sectors';
export const AAPA_SECTOR_ID='aapa_corridor';
const stops=[
 ['orbital','Orbital Area-11','start','Departure berth.'],
 ['courier','First gateway approach','distress','A courier transmits a distress signal.'],
 ['supply','Independent supply dock','dock','Fuel, provisions and repair facilities.'],
 ['maintenance','First gateway maintenance station','story','Offline service entrance.'],
 ['registry','Registry berth','dock','Independent records and medical facilities.'],
 ['crossing','Second gateway crossing','story','Local patrol and courier traffic.'],
 ['vault','Sealed Vault','story','Offline controller archive.'],
 ['controller','Third gateway controller','relay','Isolated controller service berth.']
] as const;
export const AAPA_ROUTE:Sector={
 id:AAPA_SECTOR_ID,name:'The isolated corridor',goal:'Investigate three isolated gateways.',start:'aapa:orbital',
 nodes:Object.fromEntries(stops.map(([id,name,kind,scan],i)=>{
  const key='aapa:'+id;
  const next=stops[i+1];
  const node:SectorNode={id:key,name,kind,scan,encounter:kind==='dock'?'campaign_dock':null,x:0.05+i*0.9/(stops.length-1),y:i%2===0?0.35:0.65,
   edges:next?[{to:'aapa:'+next[0],fuel:1,hazard:'low',reward:'none',note:next[1]}]:[],...(next?{}:{final:true})};
  return [key,node];
 }))
};
export interface StoryTravelLeg {choice:string;from:string;to:string;scene:string;fact?:string}
export const STORY_TRAVEL_LEGS:readonly StoryTravelLeg[]=[
 {choice:'call.depart.1',from:'aapa:orbital',to:'aapa:courier',scene:'ferryman.contact'},
 {choice:'ferryman.report.1',from:'aapa:courier',to:'aapa:supply',scene:'golden.offer',fact:'ferryman.completed'},
 {choice:'golden.depart.1',from:'aapa:supply',to:'aapa:maintenance',scene:'labyrinth.entry'},
 {choice:'labyrinth.exit.1',from:'aapa:maintenance',to:'aapa:registry',scene:'other.entry',fact:'labyrinth.completed'},
 {choice:'other.exit.1',from:'aapa:registry',to:'aapa:crossing',scene:'shores.contact',fact:'other.completed'},
 {choice:'shores.exit.1',from:'aapa:crossing',to:'aapa:vault',scene:'vault.arrival'},
 {choice:'vault.depart.1',from:'aapa:vault',to:'aapa:controller',scene:'finale.approach'}
];
