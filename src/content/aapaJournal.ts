import {aapaFollowupPages} from './aapaFollowups';
import {aapaFactionRelationshipPages} from './aapaFactionRelationships';
import type {GameState} from '../engine/types';
import {SKILLS} from '../engine/types';
import {AAPA_EPISODES} from '../engine/episodeGraph';
import {engineeringEventText,type NarrativeEvent} from '../engine/storyHistory';
import {AAPA_CHOICE_RESPONSES} from './aapaDialogue';
import {AAPA_ROUTE,STORY_TRAVEL_LEGS} from './aapaRoute';
import {aapaReceipt} from './aapaTrading';
import {CREW_DEFS,PERKS} from './crew';
import {ITEMS} from './equipment';

export type JournalSection='timeline'|'evidence'|'ship-log'|'relationships'|'followups';
export function aapaJournalAvailable(s:GameState):boolean{
 return !!s.director&&s.sectorId===AAPA_ROUTE.id&&!!AAPA_ROUTE.nodes[s.nodeId]&&s.phase!=='combat';
}
const crewName=(id:string)=>Object.hasOwn(CREW_DEFS,id)?CREW_DEFS[id].name:undefined;
const itemName=(id:string)=>Object.hasOwn(ITEMS,id)?ITEMS[id].name:undefined;
const faction:Record<string,string>={authority:'Relay Authority',haulers:'Free Haulers',choir:'Choir of Silence'};

/** Each timeline record is anchored to its existing committed history event.
 * Never infer arrival from authorisation, recovery from health, or a past
 * dialogue event from a current crew member. */
export function journalEventText(s:GameState,e:NarrativeEvent):string{
 switch(e.kind){
  case 'choice':{
   const pick=s.director?.picks.find(p=>p.scene===e.subject&&p.choice===e.detail);
   const scene=AAPA_EPISODES.scenes.find(n=>n.id===e.subject);
   const choice=scene?.choices.find(c=>c.id===e.detail);
   if(!pick||!choice)return 'Other committed choice. Authored response details unavailable.';
   const response=Object.hasOwn(AAPA_CHOICE_RESPONSES,pick.choice)?AAPA_CHOICE_RESPONSES[pick.choice].line:undefined;
   return 'Decision: '+choice.label+(response?'. Recorded response: '+response:'.');
  }
  case 'travel':return e.detail===AAPA_ROUTE.id&&e.subject===e.node&&AAPA_ROUTE.nodes[e.subject]?'Arrival recorded at '+AAPA_ROUTE.nodes[e.subject].name+'.':'Travel recorded; destination details unavailable.';
  case 'trade':return aapaReceipt(e)??'Trade recorded; receipt details unavailable.';
  case 'engineering':return engineeringEventText(e.subject,e.detail)??'Engineering change recorded; details unavailable.';
  case 'recruit':return e.detail==='joined'&&crewName(e.subject)?crewName(e.subject)+' joined the crew.':'Recruitment recorded; details unavailable.';
  case 'death':return e.detail==='dead'&&crewName(e.subject)?crewName(e.subject)+' died during the expedition.':'Crew loss recorded; details unavailable.';
  case 'installation':{
   const item=itemName(e.subject),who=e.detail.startsWith('gear:')?crewName(e.detail.slice(5)):undefined;
   if(item&&e.detail==='installed')return 'Installed '+item+'.';
   if(item&&who)return 'Equipped '+who+' with '+item+'.';
   if(item&&['removed:utility','removed:upgrade'].includes(e.detail))return 'Removed '+item+'.';
   if(e.detail==='removed:gear'&&crewName(e.subject))return 'Removed gear from '+crewName(e.subject)+'.';
   return 'Equipment change recorded; details unavailable.';
  }
  case 'training':{
   const who=crewName(e.subject),skill=e.detail.startsWith('skill:')?e.detail.slice(6):'',perk=e.detail.startsWith('perk:')?e.detail.slice(5):'';
   if(who&&SKILLS.some(k=>k===skill))return who+' improved '+skill+'.';
   if(who&&Object.hasOwn(PERKS,perk))return who+' learned '+PERKS[perk as keyof typeof PERKS].name+'.';
   return 'Training recorded; details unavailable.';
  }
  case 'battle':{
   const r=s.director?.battleReport,patrol=r?.sequence===e.sequence&&r.key===e.subject&&r.detail===e.detail;
   if(patrol){
    const outcome=e.detail==='victory'?'Patrol destroyed. Courier safety remains unverified.':e.detail==='retreat'?'Wayfarer withdrew. Custody dispute remains unresolved.':'Patrol encounter ended in expedition loss.';
    return outcome+' Hull at resolution '+r.hull+' of '+r.hullMax+'.'+(r.hullDamage!==undefined?' Recorded hull damage '+r.hullDamage+'.':'');
   }
   if(e.detail==='victory')return 'Battle victory recorded.';
   if(e.detail==='retreat')return 'Battle retreat recorded.';
   if(e.detail.startsWith('defeat:'))return 'Battle defeat recorded.';
   return 'Battle outcome recorded; details unavailable.';
  }
  case 'standing':return Object.hasOwn(faction,e.subject)&&/^-?[0-3]$/.test(e.detail)?faction[e.subject]+' standing changed to '+e.detail+'.':'Faction standing changed; details unavailable.';
  case 'clue':return 'A clue was acquired. See the retained evidence index for AAPA records.';
 }
}

/** Evidence is a current retained-fact index, not a fabricated acquisition date.
 * Source and limitations are authored descriptions of the corresponding adapter. */
export const JOURNAL_EVIDENCE:Record<string,string>={
 'evidence.dispatch_receipt':'Provisional dispatch receipt — Bell’s original allocation. The timestamp alone does not prove precognition.',
 'evidence.convoy_manifest':'Independent convoy manifest — Voss’s signed civilian copy lists seven passengers where the gateway lists six.',
 'evidence.asha_statement':'Asha’s limited, permitted statement. No medical record was authorised.',
 'evidence.paper_manifest':'Asha’s permitted paper manifest entry. No medical record was included.',
 'evidence.broker_trace':'Ren’s redacted technical trace, supplied with provenance. Not permission for remote access.',
 'evidence.public_bulletin':'Ren’s public maintenance bulletin. Public source, not personal data.',
 'evidence.lotus_discrepancy':'Jo’s signed anonymised clinic comparison. A discrepancy, not recovered memory.',
 'evidence.lotus_limited_testimony':'Voluntary testimony limited to the letter. No claim of restored recognition.',
 'evidence.route_trace':'Route mismatch identified by a scanner survey at the maintenance station.',
 'provenance.wideband_scanner':'The recorded route survey used a functioning Wideband Scanner. This is historical provenance, not current equipment condition.',
 'evidence.station_audit':'Edda’s signed, redacted station audit, retained with permission.',
 'evidence.cross_site_correlation':'Clinic and station timings show a similar pattern. Correlation is not proof of a common cause.',
 'evidence.station_observation':'Non-personal observation of the apparent order of station events.',
 'evidence.identity_dispute':'Subject-authorised registry discrepancy report. It does not determine identity.',
 'evidence.identity_provenance':'Registry confirmation of source record dates, not a ruling on identity.',
 'evidence.replacement_issuance':'Non-personal provider receipt recording the replacement transaction date.',
 'evidence.mine_traffic':'Rima’s outbound traffic counts. Memorial names excluded.',
 'evidence.isolation_report':'Signed offline isolation report from Tavi’s archive. Local controller evidence, not a universal explanation.',
 'evidence.bounded_test_trace':'Arun stopped the test. Only the permitted relay timings were kept.',
 'evidence.audit_comparison':'Archive timestamps and the signed station audit agree on the sequence of events.',
 'evidence.synthetic_audit':'Isolated scanner comparison supports the sequence, not a universal explanation.',
 'evidence.commercial_comparison':'Archive and permitted commercial trace have matching timestamps and distinct sources.',
 'evidence.dispatch_explained':'Original dispatch receipt and allocation ledger agree. No evidence of precognition.',
 'evidence.dispatch_ledger':'Dated non-personal allocation ledger extract from Tavi.',
 'evidence.liability_instructions':'Signed removal instructions from Tavi’s archive. Not a finding of guilt.',
 'evidence.issuer_link':'Provider appears in the distribution list; the link remains subject to review.',
 'evidence.liability_summary':'Aggregate injury-claim observations, with limitations.',
 'evidence.technical_copy':'Permitted non-personal technical report copy; excludes personal testimony.',
 'custody.independent':'Tavi accepted independent custody of the permitted technical copy.',
 'custody.wayfarer':'Wayfarer retains the permitted technical copy with provenance and restricted contents.',
 'evidence.sirens_pattern':'A functioning Signal Decoder identified repeating structure, not a verified translation.',
 'evidence.sirens_reference':'Senka’s historical catalogue reference. Similarity is not identification.'
};

/** Ordered history, current retained evidence, and ordinary engine log are
 * separate views. None of them changes progression or reconstructs missing history. */
export function aapaJournalPages(s:GameState,section:JournalSection):string[]{
 if(!aapaJournalAvailable(s))return [];
 if(section==='followups')return aapaFollowupPages(s);
 if(section==='relationships')return aapaFactionRelationshipPages(s);
 const d=s.director!;
 if(section==='timeline'){
  const events=s.storyHistory.events.filter(e=>!!AAPA_ROUTE.nodes[e.node]);
  const lines=['Recorded expedition timeline. Only committed history is dated; locations are the recorded post-action positions. Earlier records may be unavailable.'];
  if(!events.length)lines.push('No committed history entries recorded yet.');
  for(const e of events)lines.push('Turn '+e.turn+', recorded at '+AAPA_ROUTE.nodes[e.node].name+': '+journalEventText(s,e));
  // Travel choices and automatic retreat routing are represented by actual
  // travel/battle records, not a second invented action at the same time.
  if(d.picks.some(p=>!STORY_TRAVEL_LEGS.some(l=>l.choice===p.choice)&&
    !(p.choice==='shores.retreat.1'&&d.battleReport?.detail==='retreat')&&
    !events.some(e=>e.kind==='choice'&&e.subject===p.scene&&e.detail===p.choice)))lines.push('Some committed mission picks lack a dated history entry. Their original timing is unavailable.');
  return lines;
 }
 if(section==='ship-log'){
  const lines=['Ship log in recorded order. This is the retained engine log, not a complete historical replay.'];
  if(!s.log.length)lines.push('No ship log entries retained.');
  for(const e of s.log)lines.push('Turn '+e.turn+': '+e.text);
  return lines;
 }
 const lines=['Retained evidence and provenance. These are recorded facts and their limitations, not a determination of truth.'];
 const evidence=Object.entries(JOURNAL_EVIDENCE).filter(([fact])=>d.facts.includes(fact));
 if(!evidence.length)lines.push('No retained evidence records yet.');
 for(const [,text] of evidence)lines.push(text);
 lines.push('Current case status. These readings have no invented acquisition dates.');
 if(d.passengers)lines.push(d.passengers.status==='aboard'?'Seven passengers aboard in the emergency berth.':d.passengers.status==='transferred'?'Transfer of all seven passengers confirmed.':'Passenger transfer unconfirmed.');
 else if(d.facts.includes('ferryman.report_sent')||d.facts.includes('ferryman.tug_requested'))lines.push('Courier contact recorded. Rescue remains unconfirmed.');
 if(d.pendingTravel){
  const l=STORY_TRAVEL_LEGS.find(x=>x.choice===d.pendingTravel!.choice);
  if(l)lines.push(s.nodeId===l.to?'Physical arrival recorded; mission arrival awaits a safe stop.':'Course authorised to '+AAPA_ROUTE.nodes[l.to].name+'. Jump not yet made.');
 }
 if(d.facts.includes('gift.accepted')){
  lines.push(d.facts.includes('gift.fulfilled')?'Technical-data agreement fulfilled.':d.facts.includes('gift.released')?'Written release recorded; agreement cancelled.':d.facts.includes('gift.disputed')?'Technical-data agreement disputed, not fulfilled.':d.facts.includes('gift.pending_review')?'Technical-data agreement remains unresolved, pending review.':'Technical-data agreement remains outstanding.');
 }else if(d.facts.includes('gift.ordinary_purchase'))lines.push('Ordinary spare-parts purchase; no technical-data agreement.');
 if(d.resolution){
  lines.push(d.resolution.mode==='restore'?'Controller resolution: one tested link restored; two remain isolated.':d.resolution.mode==='isolate'?'Controller resolution: all three links remain isolated.':'Controller resolution: faulty index disabled.');
  if(d.resolution.aid)lines.push('Future supply route agreed. Deliveries are not yet confirmed.');
 }
 if(s.result)lines.push('Expedition outcome: '+s.result.title+'. '+s.result.text);
 return lines;
}
