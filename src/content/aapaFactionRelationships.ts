import type {GameState} from '../engine/types';
import {AAPA_SECTOR_ID} from './aapaRoute';

/** Authored institutions, not the unrelated legacy standing counters.
 * Relationship status is projected from the persisted evidence, never a made-up
 * reputation number or an inference of personal loyalty. */
const factions={
 civilian:'Independent civilian reviewers',
 broker:'Marshall, Carter and Dark broker',
 clinic:'Independent clinic',
 workers:'Maintenance station workers',
 mine:'Mining settlement',
 patrol:'Crossing patrol and courier hearing',
 courier:'Distress courier',
 archive:'Sealed Vault archive'
} as const;
type Faction=keyof typeof factions;
type Rule=readonly [faction:Faction,topic:string,fact:string|null,choice:string,status:string,previous?:string|null,requires?:readonly string[]];
const rules:readonly Rule[]=[
 ["civilian","review","contact.voss","call.berth.2","Civilian records received; no oversight commitment yet."],
 ["civilian","review","finale.oversight_confirmed","finale.review.1","Voss accepted civilian oversight of the review.","call.berth.2"],
 ["broker","services","contract.diagnostics_only","golden.contract.1","Restricted diagnostic services agreed; no personal or remote access."],
 ["broker","services","contract.services_declined","golden.contract.2","Additional services declined."],
 ["broker","assembly","gift.accepted","gift.offer.1","Discounted assembly agreement outstanding."],
 ["broker","assembly","gift.ordinary_purchase","gift.offer.2","Ordinary purchase; no technical-data obligation."],
 ["broker","assembly","gift.declined","gift.offer.3","Assembly offer declined; no obligation."],
 ["broker","assembly","gift.fulfilled","vault.gift.1","Permitted technical-data agreement fulfilled.","gift.offer.1"],
 ["broker","assembly","gift.released","vault.gift.2","Written release recorded; agreement cancelled.","gift.offer.1"],
 ["broker","assembly","gift.disputed","vault.gift.3","Agreement disputed, not fulfilled.","gift.offer.1"],
 ["broker","assembly","gift.pending_review","vault.gift.4","Agreement unresolved, pending review.","gift.offer.1"],
 ["clinic","care","lotus.care_provided","lotus.clinic.1","Ordinary care supported."],
 ["clinic","care","lotus.comparison_consented","lotus.clinic.2","Voluntary comparison authorised; no general consent."],
 ["clinic","care",null,"lotus.clinic.3","Patient left in Jo’s care without requesting evidence."],
 ["clinic","aid","finale.aid_committed","finale.aid.1","Receiving schedule accepted; deliveries unconfirmed.",null,["lotus.clinic.1","mine.trade.2"]],
 ["workers","assistance","labyrinth.release_repaired","labyrinth.workers.1","Offline exit repaired; no wider survival claim."],
 ["workers","assistance","labyrinth.tug_requested","labyrinth.workers.2","Evacuation requested; outcome unconfirmed."],
 ["workers","audit","evidence.station_audit","labyrinth.audit.1","Redacted audit retained with permission."],
 ["workers","audit","evidence.station_audit","labyrinth.audit.2","Anonymised comparison and station audit retained."],
 ["mine","assistance","mine.materials_delivered","mine.hail.1","Pump materials delivered."],
 ["mine","assistance","mine.repair_completed","mine.hail.2","Outer berth coolant pump repaired."],
 ["mine","trade","mine.ordinary_trade","mine.trade.1","Ordinary provisions trade completed."],
 ["mine","aid","contact.mine_aid_offer","mine.trade.2","Conditional carrier berth offered; not a delivery."],
 ["mine","aid","finale.aid_committed","finale.aid.1","Voluntary carrier schedule committed; deliveries unconfirmed.","mine.trade.2",["lotus.clinic.1"]],
 ["patrol","crossing","shores.escorted","shores.contact.1","Escorted passage agreed; custody dispute unresolved."],
 ["patrol","crossing",null,"shores.contact.2","Independent hearing agreed; no judgement."],
 ["patrol","crossing",null,"shores.contact.3","Defence engagement accepted; not proof of courier safety."],
 ["patrol","crossing","shores.neutral","shores.contact.4","Neutral service lane chosen; no custody ruling."],
 ["patrol","hearing","shores.audit_shared","shores.hearing.1","Authorised non-personal audit shared; identity unresolved.",null,["shores.contact.2"]],
 ["patrol","hearing","shores.accounts_recorded","shores.hearing.2","Both accounts recorded without judgement.",null,["shores.contact.2"]],
 ["patrol","hearing",null,"shores.hearing.3","Hearing left unresolved.",null,["shores.contact.2"]],
 ["courier","assistance","ferryman.rescue_committed","ferryman.contact.1","Emergency embarkation committed; later transfer is a separate outcome."],
 ["courier","assistance","ferryman.tug_requested","ferryman.contact.2","Tug requested; rescue unconfirmed."],
 ["courier","assistance","ferryman.salvage_taken","ferryman.contact.3","Salvage taken; no passenger rescue."],
 ["courier","assistance","ferryman.report_sent","ferryman.contact.4","Distress coordinates sent; rescue unconfirmed."],
 ["archive","custody","custody.independent","vault.copy.1","Independent custody of permitted technical copy accepted."],
 ["archive","custody","custody.wayfarer","vault.copy.2","Technical copy retained aboard Wayfarer, not independent custody."],
 ["archive","custody",null,"vault.copy.3","Investigation summary retained only."],
 ["archive","review","finale.oversight_confirmed","finale.review.1","Tavi accepted technical review mandate.",null,["call.berth.2"]]
];
const prerequisiteFacts:Record<string,string>={"gift.offer.1":"gift.accepted","mine.trade.2":"contact.mine_aid_offer","lotus.clinic.1":"lotus.care_provided","call.berth.2":"contact.voss"};
export interface FactionRelationship{
 faction:Faction;topic:string;choice:string|null;sequence:number|null;status:string;
}
export function factionRelationshipFactIds():string[]{
 return [...new Set([...rules.flatMap(r=>r[2]?[r[2]]:[]),...Object.values(prerequisiteFacts),'ferryman.transfer_confirmed'])].sort();
}
function committed(s:GameState,choice:string,fact?:string|null):number|undefined{
 const d=s.director!,scene=choice.slice(0,choice.lastIndexOf('.'));
 if(fact&&!d.facts.includes(fact))return undefined;
 if(!d.picks.some(p=>p.scene===scene&&p.choice===choice))return undefined;
 const events=s.storyHistory.events.filter(e=>e.kind==='choice'&&e.subject===scene&&e.detail===choice);
 return events.length===1?events[0].sequence:undefined;
}

/** One current state per relationship topic. Only verified ordered follow-ups
 * can supersede a prior agreement. Contradictory alternative sources are not
 * resolved by assuming whichever one happened last. */
export function aapaFactionRelationships(s:GameState):FactionRelationship[]{
 const d=s.director;
 if(!d||s.sectorId!==AAPA_SECTOR_ID)return [];
 const result:FactionRelationship[]=[];
 for(const faction of Object.keys(factions) as Faction[]){
  const topics=[...new Set(rules.filter(r=>r[0]===faction).map(r=>r[1]))];
  for(const topic of topics){
   const candidates=rules.filter(r=>r[0]===faction&&r[1]===topic).flatMap(r=>{
    const sequence=committed(s,r[3],r[2]);
    if(sequence===undefined||(r[6]??[]).some(c=>{
     const prior=committed(s,c,prerequisiteFacts[c]);return prior===undefined||prior>=sequence;
    }))return [];
    return [{rule:r,sequence}];
   });
   const base=candidates.filter(c=>!c.rule[5]);
   if(!base.length)continue;
   const conflict=()=>result.push({faction,topic,choice:null,sequence:null,status:'Conflicting committed records; status cannot be established.'});
   if(base.length!==1){conflict();continue;}
   const follow=candidates.filter(c=>c.rule[5]===base[0].rule[3]&&c.sequence>base[0].sequence);
   if(follow.length>1){conflict();continue;}
   const current=follow[0]??base[0];
   result.push({faction,topic,choice:current.rule[3],sequence:current.sequence,status:current.rule[4]});
  }
 }
 // Transfer is a real committed arrival, not an additional dialogue choice.
 const rescue=committed(s,'ferryman.contact.1','ferryman.rescue_committed');
 const arrived=s.storyHistory.events.find(e=>e.kind==='travel'&&e.subject==='aapa:supply'&&e.detail===AAPA_SECTOR_ID&&e.node==='aapa:supply'&&rescue!==undefined&&e.sequence>rescue);
 if(rescue!==undefined&&arrived&&d.picks.some(p=>p.scene==='ferryman.report'&&p.choice==='ferryman.report.1')&&d.passengers?.status==='transferred'&&d.facts.includes('ferryman.transfer_confirmed')&&result.some(r=>r.faction==='courier'&&r.topic==='assistance'&&r.choice==='ferryman.contact.1')){
  result.push({faction:'courier',topic:'transfer',choice:'ferryman.report.1',sequence:arrived.sequence,status:'Transfer of seven passengers confirmed.'});
 }
 // Use the bound patrol report, never generic enemy totals or inferred loyalty.
 const defence=committed(s,'shores.contact.3'),report=d.battleReport;
 if(defence!==undefined&&report&&report.sequence>defence&&result.some(r=>r.faction==='patrol'&&r.topic==='crossing'&&r.choice==='shores.contact.3')&&s.storyHistory.events.some(e=>e.kind==='battle'&&e.sequence===report.sequence&&e.subject===report.key&&e.detail===report.detail)){
  result.push({faction:'patrol',topic:'outcome',choice:null,sequence:report.sequence,status:report.detail==='victory'?'Patrol engagement won; courier safety unverified.':report.detail==='retreat'?'Wayfarer withdrew; custody dispute unresolved.':'Expedition lost in the patrol engagement; courier safety unverified.'});
 }
 return result;
}
export function aapaFactionRelationshipPages(s:GameState):string[]{
 if(!s.director||s.sectorId!==AAPA_SECTOR_ID)return [];
 const records=aapaFactionRelationships(s);
 const lines=['Faction relationships: recorded contacts, agreements and outcomes. Not a reputation score or proof of loyalty.'];
 if(!records.length)lines.push('No verified faction relationship records yet.');
 for(const r of records)lines.push(factions[r.faction]+': '+r.status);
 return lines;
}
