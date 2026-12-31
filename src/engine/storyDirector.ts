/** SG06A: persistent director and explicitly supported local narrative transactions.
 * Not enabled by any live game mode. Travel, combat, custody and external NPC adapters
 * must be implemented before their choices are registered. No generic success fallback. */
import { AAPA_EPISODES as pack, advanceEpisode, enterOptionalEpisode, episodeScene, initialEpisodeCursor, resolveEpisodeRoute } from './episodeGraph';
import { AAPA_SECTOR_ID, STORY_TRAVEL_LEGS } from '../content/aapaRoute';
import type { EpisodeCursor } from './episodeGraph';
import { narrativeSafeStop, predicatesMet, predicateMet, dispatchNarrative } from './storyDispatch';
import type { NarrativePredicate } from './storyDispatch';
import { cargoUnits } from './equipment';
import { LIMITS } from '../content/equipment';
import { startCombat } from './combat';
import { Rng } from './rng';
import type { CommittedRoute } from './episodeGraph';
import type { GameState, Inventory } from './types';


// The departure archive contains only these signed extracts. Permission
// applies to this particular recording, independently of crew trust.
const archive: Record<string,{line:string;share:boolean}> = {
  mara:{line:'I drew the route on the kitchen wall for my little brother. He added a shortcut through the sun. If I don’t come back, you can play this bit at the expedition memorial.',share:true},
  ivo:{line:'That knocking in the background is the loose handle on my mug. I kept meaning to fix it. Keep this one between us, will you?',share:false},
  nia:{line:'We planted basil in a sample tray today. If you play this at the expedition memorial, and you have my permission, tell them it came up in six days.',share:true},
};
export function memorialRecording(s:GameState){
  for(const event of s.storyHistory.events){
    if(event.kind!=='death'||event.detail!=='dead'||!Object.hasOwn(archive,event.subject))continue;
    const crew=s.crew.find(c=>c.id===event.subject&&c.status==='dead');
    if(crew)return {id:crew.id,name:crew.name,sequence:event.sequence,...archive[crew.id]};
  }
  return undefined;
}
const memorialChoice=(id:string)=>id==='other.review.3'||id.startsWith('other.memorial.');

export interface PatrolBattleReport {
  key:string;
  sequence:number;
  detail:'victory'|'retreat'|'defeat:hull'|'defeat:crew'|'defeat:stranded';
  hull:number;
  hullMax:number;
  hullDamage?:number;
  lostCrewIds:string[];
}
export interface DirectorState {
  version:1;
  cursor:EpisodeCursor;
  facts:string[];
  picks:{scene:string;choice:string;recordingId?:string;session?:{id:string;participant:'Arun Dey';scope:'single test and relay timings';withdrawn:true};resumeTo?:string}[];
  passengers?:{count:7;status:'aboard'|'transferred'|'unconfirmed'};
  battle?:{key:string;afterSequence:number;hullLostBefore?:number};
  battleReport?:PatrolBattleReport;
  resolution?:{mode:'restore'|'isolate'|'disable';links:0|1;oversight:boolean;aid:boolean};
  consoleTest?:'passed'|'failed';
  pendingTravel?:{choice:string;afterSequence:number};
}
export function freshDirector():DirectorState {
  return {version:1,cursor:initialEpisodeCursor(pack),facts:[],picks:[]};
}
interface Adapter {
  requires?:NarrativePredicate[];
  facts?:string[];
  needsFacts?:string[];
  cost?:Partial<Inventory>;
  gain?:Partial<Inventory>;
  anyFacts?:string[];
  anyRequires?:NarrativePredicate[];
  passengers?:'embark';
  console?:'ack'|'test'|'restore'|'isolate'|'shutdown'|'disable'|'finish';
  combat?:boolean;
  equipment?:'purchase'|'install'|'hold';
  result:string;
  preview:string;
}
const adapters:Record<string,Adapter>={
  'golden.offer.1':{equipment:'purchase',cost:{scrap:5},facts:['golden.hardware_purchased'],preview:'Spend five scrap for a Wideband Scanner diagnostic module; no remote access.',result:'Ren delivers the diagnostic hardware into the hold.'},
  'golden.install.1':{equipment:'install',facts:['golden.hardware_installed'],preview:'Install the acquired scanner in the empty utility slot.',result:'The scanner is installed. It still requires functioning systems.'},
  'golden.install.2':{equipment:'hold',preview:'Keep the acquired hardware in cargo.',result:'The hardware remains in the hold.'},
  'gift.offer.2':{cost:{scrap:4},gain:{parts:2},facts:['gift.ordinary_purchase'],preview:'Spend four scrap for two parts without data obligation.',result:'Ren issues an ordinary purchase receipt.'},
  'broken.entry.1':{facts:['broken.explanation'],preview:'Arrange an independent clinical explanation; no access authorised.',result:'Jo explains the distinction between measurement and intervention.'},
  'broken.entry.3':{facts:['broken.referred'],preview:'Refer to the local clinician without consenting on Arun’s behalf.',result:'Jo takes the request for independent review.'},
  'broken.decision.1':{needsFacts:['broken.explanation'],preview:'One supervised test with Arun’s own stop switch. No continuing access.',result:'Jo: Arun confirmed the limits and pressed Start himself. His thumb stayed on the red switch.'},
  'broken.revoke.1':{facts:['evidence.bounded_test_trace'],preview:'Keep only the authorised equipment timings.',result:'Jo: The trace shows when the relay opened and closed. Nothing from Arun went with it.'},
  'broken.revoke.2':{preview:'Delete the optional copy. Keep the consent and withdrawal record.',result:'Jo: The copy is gone. The record still shows when Arun said yes and when he stopped us.'},
  'broken.decision.2':{facts:['broken.offline'],preview:'Offer local assessment without remote intervention.',result:'Arun elects to continue offline.'},
  'mine.trade.1':{cost:{scrap:3},gain:{supplies:2},facts:['mine.ordinary_trade'],preview:'Spend three scrap for two supplies.',result:'The settlement transfers the provisions.'},
  'vault.arrival.3':{needsFacts:['labyrinth.release_repaired','evidence.station_audit'],facts:['evidence.isolation_report','evidence.audit_comparison'],preview:'Ask Edda to confirm the comparison remotely using the signed audit.',result:'Edda confirms the chronology and Tavi supplies the report.'},
  'vault.report.1':{requires:[{kind:'module',id:'wideband_scanner'}],facts:['evidence.synthetic_audit'],preview:'Run a non-personal comparison using the installed working scanner.',result:'The isolated comparison supports the sequence of events, not a universal explanation.'},
  'vault.report.2':{needsFacts:['evidence.broker_trace'],facts:['evidence.commercial_comparison'],preview:'Compare the permitted commercial trace with the offline report.',result:'Tavi records matching timestamps and distinct sources.'},
  'vault.copy.1':{needsFacts:['evidence.isolation_report'],facts:['custody.independent','evidence.technical_copy'],preview:'Tavi accepts an independent copy of the non-personal isolation report only.',result:'Tavi signs a custody receipt for the permitted report.'},
  'vault.copy.2':{needsFacts:['evidence.isolation_report'],facts:['custody.wayfarer','evidence.technical_copy'],preview:'Keep a permitted technical copy aboard, excluding personal testimony.',result:'The crew records the report’s provenance and restricted contents.'},
  'vault.gift.1':{needsFacts:['gift.accepted','evidence.technical_copy'],facts:['gift.fulfilled'],preview:'Share a permitted non-personal technical copy only.',result:'Ren acknowledges fulfilment of the technical-data agreement.'},
  'vault.gift.4':{needsFacts:['gift.accepted'],facts:['gift.pending_review'],preview:'Explain that no permitted trace is available; retain unresolved obligation.',result:'Ren records the matter for later review.'},
  'sirens.signal.1':{requires:[{kind:'module',id:'wideband_scanner'}],facts:['evidence.sirens_pattern'],preview:'Compare the modulation using a working Wideband Scanner’s signal decoder.',result:'The decoder identifies a repeating structure, not a verified translation.'},
  'sirens.interpret.2':{facts:['sirens.second_review'],preview:'Request a second independent interpretation without treating the signal as instruction.',result:'Senka sends a request for independent review. No conclusion yet.'},
  'finale.approach.2':{facts:['console.acknowledged'],preview:'Record acknowledgement over the unaffected channel; no restart.',result:'The review request is acknowledged outside the index.'},
  'return.report.1':{needsFacts:['evidence.isolation_report'],facts:['report.technical'],preview:'Send the permitted isolation report and actual resolution only.',result:'Bell acknowledges the technical report.'},
  'return.report.2':{needsFacts:['custody.independent'],facts:['report.restricted_custody'],preview:'Retain the restricted material with its authorised custodian.',result:'Tavi confirms custody; Bell acknowledges the permitted summary.'},

  'shores.contact.1':{requires:[{kind:'skill',skill:'diplomacy',minimum:2}],facts:['shores.escorted'],preview:'Negotiate escorted neutral passage; no claim of courier safety.',result:'The patrol agrees to escort the Wayfarer.'},
  'shores.contact.2':{anyFacts:['evidence.station_audit','evidence.convoy_manifest'],preview:'Offer independent review of the competing accounts.',result:'Both parties agree to a hearing.'},
  'shores.contact.3':{combat:true,preview:'Enter combat with the patrol. Victory does not establish courier safety.',result:'The Wayfarer accepts the defence request.'},
  'shores.contact.4':{facts:['shores.neutral'],preview:'Free neutral passage; no claim of rescue.',result:'The Wayfarer takes the neutral service lane.'},
  'shores.hearing.1':{needsFacts:['evidence.station_audit'],facts:['shores.audit_shared'],preview:'Share only the authorised non-personal audit.',result:'The patrol records the audit without ruling on identity.'},
  'shores.hearing.2':{facts:['shores.accounts_recorded'],preview:'Record both accounts without judgement.',result:'Both accounts remain on file.'},
  'shores.victory.1':{preview:'Request status; no confirmed courier outcome.',result:'The courier status remains unverified.'},
  'shores.victory.2':{preview:'Continue without further contact.',result:'The Wayfarer leaves the crossing.'},
  'shores.retreat.1':{facts:['shores.neutral'],preview:'Continue via the neutral route; no further combat.',result:'The Wayfarer disengages.'},
  'finale.approach.1':{console:'ack',facts:['console.acknowledged'],preview:'Acknowledge through the offline console; no restart.',result:'LANTERN records the review request outside the disputed index.'},
  'finale.review.1':{needsFacts:['evidence.isolation_report','evidence.audit_comparison','contact.voss'],facts:['finale.oversight_confirmed'],preview:'Tavi and Voss must both accept the review mandate; signed report and independent audit required.',result:'Tavi accepts technical review and Voss accepts civilian oversight. Both record their commitments on the unaffected channel.'},
  'finale.aid.1':{needsFacts:['contact.mine_aid_offer','lotus.care_provided'],facts:['finale.aid_committed'],preview:'Ask Rima and Jo to confirm carrier capacity and receiving terms. No delivery yet.',result:'Rima confirms an available berth on the next carrier; Jo accepts the receiving schedule. Both acknowledge the voluntary route.'},
  'finale.decision.1':{console:'test',needsFacts:['console.acknowledged','evidence.isolation_report'],preview:'Run an isolated synthetic bypass test, without opening any link.',result:'The offline console tests a non-personal synthetic record.'},
  'finale.decision.2':{console:'isolate',facts:['resolution.isolate'],preview:'Keep all three links isolated. No resource cost.',result:'LANTERN records the isolation decision outside its index.'},
  'finale.decision.3':{console:'shutdown',needsFacts:['console.acknowledged','evidence.isolation_report'],preview:'Review the shutdown inventory; no immediate change.',result:'The offline console presents the subsystem shutdown procedure.'},
  'finale.test.1':{console:'restore',facts:['resolution.restore'],preview:'Authorise only the single successfully tested link.',result:'One tested connection is restored. Two remain isolated.'},
  'finale.test.2':{console:'isolate',facts:['resolution.isolate'],preview:'Keep all links isolated after the test.',result:'The test report is retained; all links remain isolated.'},
  'finale.shutdown.1':{console:'disable',facts:['resolution.disable'],preview:'Permanently disable the faulty index; unexported subsystem-only records are lost. No hull damage.',result:'The faulty index is disabled. The other controller functions remain available.'},
  'return.report.3':{facts:['report.minimal'],preview:'Send only the actual resolution and its limitations.',result:'Bell acknowledges the minimal resolution notice.'},
  'return.personal.1':{console:'finish',preview:'Conclude the expedition with its committed outcome.',result:'The Wayfarer has sent its last report.'},

  'ferryman.contact.1':{cost:{supplies:2,parts:1},passengers:'embark',facts:['ferryman.rescue_committed'],preview:'Spend two supplies and one part. Seven passengers occupy the emergency berth, not crew slots.',result:'The last passenger crosses carrying a folded paper manifest.'},
  'ferryman.contact.2':{facts:['ferryman.tug_requested'],preview:'Free. Request a tug; rescue is not confirmed.',result:'The tug asks for the courier coordinates and begins its approach.'},
  'ferryman.contact.3':{gain:{scrap:2},facts:['ferryman.salvage_taken'],preview:'Gain two scrap. No passenger rescue.',result:'A loose cargo rack is secured. The courier continues transmitting.'},
  'ferryman.contact.4':{facts:['ferryman.report_sent'],preview:'Free. Send coordinates; outcome unknown.',result:'The emergency frequency acknowledges the position.'},
  'ferryman.passenger.1':{needsFacts:['ferryman.rescue_committed'],facts:['evidence.asha_statement','evidence.paper_manifest'],preview:'Copy only the permitted manifest entry, not medical records.',result:'Asha: Copy the entry. Not my medical record.'},
  'ferryman.passenger.2':{needsFacts:['ferryman.rescue_committed'],facts:['asha.privacy_respected'],preview:'No additional evidence or obligation to testify.',result:'Asha: Thank you. I would like somewhere quiet.'},
  'ferryman.tug.1':{preview:'Continue; no confirmed rescue.',result:'The tug will report when the hatch is secure.'},
  'golden.offer.2':{anyRequires:[{kind:'skill',skill:'diplomacy',minimum:2}],anyFacts:['ferryman.transfer_confirmed'],facts:['evidence.broker_trace'],preview:'Requires diplomacy skill two or a confirmed rescue transfer. No purchase.',result:'Ren releases a redacted technical trace with provenance attached.'},
  'golden.contract.1':{facts:['contract.diagnostics_only'],preview:'Diagnostic equipment traces only; no personal memory or remote intervention consent.',result:'Ren signs the restricted agreement.'},
  'lotus.clinic.2':{facts:['lotus.comparison_consented'],preview:'Voluntary comparison only; do not read the private letter aloud.',result:'Patient: You can compare them. Please do not read the letter aloud.'},
  'lotus.compare.1':{needsFacts:['lotus.comparison_consented'],facts:['evidence.lotus_discrepancy'],preview:'Keep only the anonymised discrepancy.',result:'Jo signs the comparison report.'},
  'lotus.compare.2':{preview:'Retain no comparison record.',result:'The letter returns to its envelope.'},
  'lotus.witness.1':{facts:['evidence.lotus_limited_testimony'],preview:'Voluntary testimony limited to the letter.',result:'Patient: I can tell you about the letter. I cannot tell you about the man.'},
  'gift.offer.1':{cost:{scrap:2},gain:{parts:2},facts:['gift.accepted'],preview:'Spend two scrap for two parts and accept first refusal on non-personal technical traces.',result:'Ren issues a receipt and separate signed agreement.'},
  'gift.delivery.1':{needsFacts:['gift.accepted'],preview:'Acknowledge terms without adding permissions.',result:'Personal records are excluded.'},
  'labyrinth.entry.1':{requires:[{kind:'module',id:'wideband_scanner'}],facts:['evidence.route_trace','provenance.wideband_scanner'],preview:'Requires a currently functioning installed Wideband Scanner.',result:'A scanner survey identifies the route mismatch.'},
  'labyrinth.workers.1':{cost:{parts:1},facts:['labyrinth.release_repaired'],preview:'Spend one part to open the offline exit, not the gateway.',result:'The workers leave through the repaired hatch.'},
  'labyrinth.workers.2':{facts:['labyrinth.tug_requested'],preview:'Free evacuation request; no confirmed evacuation.',result:'The tug confirms a rendezvous.'},
  'labyrinth.audit.1':{facts:['evidence.station_audit'],preview:'Retain redacted records with workers permission.',result:'Edda signs a redacted copy.'},
  'labyrinth.audit.2':{needsFacts:['evidence.lotus_discrepancy'],facts:['evidence.cross_site_correlation','evidence.station_audit'],preview:'Compare anonymised clinic evidence with the station audit.',result:'The timings show a similar pattern, not proof of the same cause.'},
  'other.entry.1':{facts:['evidence.identity_dispute'],preview:'Retain only the subject-authorised discrepancy report.',result:'They authorise a restricted discrepancy report, not a determination of identity.'},
  'other.entry.2':{anyFacts:['evidence.convoy_manifest','evidence.station_audit'],facts:['evidence.identity_provenance'],preview:'Requires independent manifest or signed station audit.',result:'The registry confirms the dates of the source records.'},
  'other.review.1':{facts:['evidence.replacement_issuance'],preview:'Retain the transaction date, not a name.',result:'The provider returns the non-personal receipt.'},
  'mine.hail.1':{cost:{parts:2},facts:['mine.materials_delivered'],preview:'Spend two parts; no permission to enter memorial area.',result:'The assembly is delivered.'},
  'mine.hail.2':{requires:[{kind:'skill',skill:'engineering',minimum:2}],facts:['mine.repair_completed'],preview:'Requires a conscious available engineer; settlement supplies parts.',result:'The crew helps restore the outer berth coolant pump.'},
  'mine.hail.3':{preview:'Open public trade discussion without obligation.',result:'Rima opens the public trade terminal.'},
  'mine.trade.2':{anyFacts:['mine.materials_delivered','mine.repair_completed','ferryman.transfer_confirmed'],facts:['contact.mine_aid_offer'],preview:'Requires confirmed assistance. No delivery or carrier commitment.',result:'Rima offers a conditional cargo berth for future aid.'},
  'mine.trade.3':{facts:['evidence.mine_traffic'],preview:'Free non-personal traffic summary.',result:'Rima sends the outbound traffic counts, without memorial names.'},
  'vault.arrival.2':{needsFacts:['evidence.station_audit'],facts:['evidence.isolation_report','evidence.audit_comparison'],preview:'Compare signed station audit with archive timestamps.',result:'The records agree about the order of events.'},
  'vault.liability.1':{facts:['evidence.liability_instructions'],preview:'Keep signed documents, not a finding of guilt.',result:'Tavi exports the signed instructions.'},
  'vault.liability.2':{needsFacts:['evidence.replacement_issuance'],facts:['evidence.liability_instructions','evidence.issuer_link'],preview:'Compare non-personal issuer and date.',result:'The original provider appears in the distribution list. The link remains subject to review.'},
  'vault.gift.2':{needsFacts:['gift.accepted'],cost:{scrap:2},facts:['gift.released'],preview:'Pay two scrap for the broker’s explicit written release.',result:'Ren accepts payment and cancels the obligation in writing.'},
  'vault.gift.3':{needsFacts:['gift.accepted'],facts:['gift.disputed'],preview:'No payment. Obligation disputed, not fulfilled.',result:'Ren registers a dispute, not a criminal judgement.'},
  'sirens.signal.2':{facts:['evidence.sirens_reference'],preview:'Historical catalogue reference, not a new translation.',result:'Senka supplies a reference to SCP-3417 and the uncertainty of its interpretation.'},
  'sirens.interpret.1':{facts:['sirens.uncertainty_preserved'],preview:'Retain competing hypotheses as disputed.',result:'The listening station files both readings as disputed.'},
  'sirens.interpret.3':{preview:'No interpretation circulated.',result:'No instruction is circulated.'},

  'call.berth.1':{facts:['evidence.dispatch_receipt'],preview:'Free. Retain the provisional dispatch receipt.',result:'Bell: Here is the original allocation. Someone has already marked the inspection complete.'},
  'call.berth.2':{facts:['evidence.convoy_manifest','contact.voss'],preview:'Free. Request independent civilian records.',result:'Voss: There are seven passengers on my signed manifest. The gateway lists six. I am sending the paper copy.'},
  'call.berth.3':{preview:'Free. No additional evidence.',result:'Bell: Keep the transmission. We can argue about its timestamp after you reach the gateway.'},
  'golden.offer.3':{facts:['evidence.public_bulletin','labyrinth.station_survey'],preview:'Free. Keep the maintenance bulletin and its Labyrinth bypass survey.',result:'Ren: Then take the public maintenance bulletin. It will take longer, but it is yours. There’s a survey of the Labyrinth folded inside. Follow the blue pencil marks.'},
  'golden.contract.2':{facts:['contract.services_declined'],preview:'No broker access or new service commitment.',result:'Jo files a copy of the refusal.'},
  'lotus.clinic.1':{cost:{supplies:1},facts:['lotus.care_provided'],preview:'Spend one supply on ordinary care.',result:'Jo provides a meal and a private berth.'},
  'lotus.clinic.3':{preview:'Free. No additional evidence.',result:'Jo: I will look after her.'},
  'lotus.witness.2':{preview:'No testimony requested.',result:'The patient remains in Jo’s care.'},
  'lotus.end.1':{facts:['lotus.completed'],preview:'Return to the suspended scene.',result:'You return to the dock.'},
  'gift.offer.3':{facts:['gift.declined'],preview:'No cost or obligation.',result:'Ren: Fair enough. I will keep the offer on file.'},
  'gift.end.1':{facts:['gift.completed'],preview:'Return to the suspended scene.',result:'You return to the dock.'},
  'labyrinth.entry.2':{requires:[{kind:'skill',skill:'engineering',minimum:2}],facts:['labyrinth.engineer_route'],preview:'Requires an available engineer with skill two or higher.',result:'The crew tests the junction against physical reference marks.'},
  'labyrinth.entry.3':{needsFacts:['labyrinth.station_survey'],preview:'Follow the marked bypass to the workers. No equipment or supplies needed.',result:'Narrator: The blue line on Ren’s survey ends at a blank wall. You brush away the dust and find a recessed handle. Four people on the other side help you pull.'},
  'labyrinth.entry.4':{preview:'Free. Leave the side archive unexamined.',result:'You reach the workers through the offline emergency entrance.'},
  'labyrinth.workers.3':{preview:'Free. Evacuation remains unresolved.',result:'Edda: Take your time with the records. Just remember we are still in here.'},
  'labyrinth.audit.3':{facts:['evidence.station_observation'],preview:'Retain only a non-personal observation.',result:'A summary notes the apparent order of events.'},
  'other.entry.3':{facts:['other.privacy_respected'],preview:'No new personal evidence.',result:'Jo keeps the records in private custody.'},
  'other.review.3':{preview:"Play the archived recording. No change to crew status.",result:"Jo: This was recorded before launch. I’ll play it here, on the cabin speaker."},
  'other.memorial.1':{preview:"Keep the recording in the private crew archive.",result:"Narrator: You put the recording in the crew archive. Only the people aboard can open it."},
  'other.memorial.2':{preview:"Include the authorised extract in the expedition memorial.",result:"Narrator: You add the approved extract to the expedition memorial. The original stays aboard."},
  'other.memorial.3':{preview:"Stop playback without changing custody.",result:"Narrator: The speaker clicks off. You leave the recording where you found it."},
  'other.review.2':{preview:'No additional evidence or imposed identity.',result:'The subject retains control of their copies.'},
  'broken.entry.2':{facts:['broken.offline'],preview:'No remote access; ordinary care continues.',result:'Jo continues offline assessment.'},
  'broken.end.1':{facts:['broken.completed'],preview:'Return to the suspended scene.',result:'You leave the clinic.'},
  'mine.hail.4':{facts:['mine.departed'],preview:'No resource change.',result:'You leave the memorial boundary undisturbed.'},
  'mine.end.1':{facts:['mine.completed'],preview:'Return to the suspended scene.',result:'The outer berth lights remain lit.'},
  'shores.hearing.3':{preview:'Withdraw without a judgement.',result:'Both statements remain unresolved.'},
  'vault.arrival.1':{facts:['evidence.isolation_report'],preview:'Free. Retain the signed offline report.',result:'Tavi retrieves a signed printout.'},
  'vault.report.3':{preview:'Free. No independent diagnostic test.',result:'The report is copied to an isolated journal.'},
  'vault.dispatch.1':{needsFacts:['evidence.dispatch_receipt'],facts:['evidence.dispatch_explained'],preview:'Compare the original receipt and allocation ledger.',result:'The two independent copies agree.'},
  'vault.dispatch.2':{facts:['evidence.dispatch_ledger'],preview:'Free. Retain the archive explanation.',result:'Tavi provides the dated non-personal extract.'},
  'vault.liability.3':{facts:['evidence.liability_summary'],preview:'Retain aggregate observations only.',result:'The claim count is retained with its limitations.'},
  'vault.copy.3':{preview:'Retain only the investigation summary.',result:'Your journal retains the summary and its provenance.'},
  'sirens.signal.3':{preview:'No cost or evidence acquisition.',result:'The buoy continues listening.'},
  'sirens.end.1':{facts:['sirens.completed'],preview:'Return to the suspended scene.',result:'You resume the expedition.'},
  'finale.review.2':{preview:'No claim of independent oversight.',result:'The controller and expedition log the limits of the available evidence.'},
  'finale.aid.2':{preview:'No new commitments.',result:'No additional route is promised.'},
  'finale.shutdown.2':{preview:'Cancel without changing the subsystem.',result:'The subsystem remains isolated.'}
};
/** Detached inventory for the narrative coverage regression gate; not a reachability claim. */
export function directorImplementedChoiceIds():string[]{
 return [...Object.keys(adapters),...STORY_TRAVEL_LEGS.map(l=>l.choice)].sort();
}
/** Detached inventory of declarative fact writers and prerequisites.
 * Hand-written gameplay and presentation readers are reviewed separately in the audit. */
export function directorFactDependencies():{id:string;producers:string[];choiceGuards:string[]}[]{
 const rows=new Map<string,{id:string;producers:string[];choiceGuards:string[]}>();
 const add=(id:string,field:'producers'|'choiceGuards',value:string)=>{
  const row=rows.get(id)??{id,producers:[],choiceGuards:[]};
  if(!row[field].includes(value))row[field].push(value);
  rows.set(id,row);
 };
 for(const [choice,a] of Object.entries(adapters)){
  for(const f of a.facts??[])add(f,'producers','choice:'+choice);
  for(const f of a.needsFacts??[])add(f,'choiceGuards','all:'+choice);
  for(const f of a.anyFacts??[])add(f,'choiceGuards','any:'+choice);
 }
 for(const leg of STORY_TRAVEL_LEGS)if(leg.fact)add(leg.fact,'producers','arrival:'+leg.choice);
 add('ferryman.transfer_confirmed','producers','arrival:passenger-transfer');
 add('shores.neutral','producers','battle:retreat');
 return [...rows.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(r=>({
  id:r.id,producers:r.producers.sort(),choiceGuards:r.choiceGuards.sort()
 }));
}
const optionalWindows:Record<string,readonly string[]>={
 '04':['golden.depart'],'05':['golden.depart'],'08':['other.exit'],'09':['golden.depart','other.exit'],'12':['vault.depart']
};
export function availableDirectorChoices(s:GameState):{id:string;label:string;preview:string}[]{
  const d=s.director;
  if(!d||d.pendingTravel||!narrativeSafeStop(s))return [];
  const choices=episodeScene(pack,d.cursor.node).choices;
  // The patrol occurs after the registry. Reopen only the recording choice
  // at the personal report, never the registry's identity decisions.
  const replay=d.cursor.node==='return.personal'&&d.picks.at(-1)?.scene==='return.report'&&
    !d.picks.some(p=>memorialChoice(p.choice))&&memorialRecording(s);
  const extra=replay?episodeScene(pack,'other.review').choices.filter(c=>c.id==='other.review.3'):[];
  return [...extra,...choices].flatMap(c=>{
    const a=Object.hasOwn(adapters,c.id)?adapters[c.id]:undefined;
    if(!a||!predicatesMet(s,a.requires??[])||!(a.needsFacts??[]).every(f=>d.facts.includes(f)))return [];
    if((a.anyFacts||a.anyRequires)&&!(a.anyFacts??[]).some(f=>d.facts.includes(f))&&!(a.anyRequires??[]).some(p=>predicateMet(s,p)))return [];
    if(a.equipment==='purchase'&&(cargoUnits(s)>=LIMITS.unequippedItemUnits||s.ship.systems.cargo.integrity<=0))return [];
    if(a.equipment==='install'&&(s.equipment.utility!==null||!(s.equipment.cargo.wideband_scanner>0)||s.ship.systems.cargo.integrity<=0))return [];
    if(c.id==='vault.gift.4'&&d.facts.includes('evidence.technical_copy'))return [];
    if(a.combat&&(s.sectorId!==AAPA_SECTOR_ID||s.nodeId!=='aapa:crossing'||d.battle||s.ship.systems.weapons.integrity<=0))return [];
    if(a.console&&(s.sectorId!==AAPA_SECTOR_ID||s.nodeId!=='aapa:controller'))return [];
    if(a.console&&a.console!=='isolate'&&a.console!=='finish'&&(s.nodeId!=='aapa:controller'||s.ship.systems.bridge.integrity<=0))return [];
    if(a.console==='restore'&&d.consoleTest!=='passed')return [];
    if(a.console==='disable'&&(!d.facts.includes('console.acknowledged')||!d.facts.includes('evidence.isolation_report')))return [];
    if(a.console==='finish'&&!d.resolution)return [];
    if(a.passengers&&(d.passengers||s.ship.hull<10||s.ship.oxygen<5||s.ship.systems.life_support.integrity<=0||s.ship.systems.life_support.power<=0||s.ship.systems.cargo.integrity<=0))return [];
    if(Object.entries(a.cost??{}).some(([k,v])=>s.inventory[k as keyof Inventory]<v))return [];
    if(c.id==='broken.decision.1'&&(d.cursor.resume!=='other.exit'||d.picks.at(-1)?.choice!=='broken.entry.1'||
       !s.storyHistory.events.some(e=>e.kind==='choice'&&e.subject==='broken.entry'&&e.detail==='broken.entry.1')||
       d.picks.some(p=>p.session)||s.ship.systems.medbay.integrity<=0))return [];
    if(c.id.startsWith('broken.revoke.')&&(!d.picks.at(-1)?.session?.withdrawn||directorPersistenceProblem(s)))return [];
    if(memorialChoice(c.id)){
      const recording=memorialRecording(s);
      if(!recording || (c.id==='other.memorial.2'&&!recording.share))return [];
      if(c.id!=='other.review.3' && d.picks.at(-1)?.recordingId!==recording.id)return [];
      return [{id:c.id,label:c.label,preview:recording.name+'. '+a.preview}];
    }
    return [{id:c.id,label:c.label,preview:a.preview}];
  });
}
export function availableOptionalEpisodes(s:GameState):string[]{
 const d=s.director;
 if(!d||d.pendingTravel||!narrativeSafeStop(s)||d.cursor.resume)return [];
 return Object.entries(optionalWindows).filter(([id,nodes])=>nodes.includes(d.cursor.node)&&!d.cursor.completed.includes(id)).map(([id])=>id);
}
/** Atomic on a detached reducer copy. Caller must use returned state, never mutate input. */
export function directorChoose(s:GameState,id:string):{state:GameState;result:string|null;error:string|null}{
 if(!availableDirectorChoices(s).some(c=>c.id===id))return {state:s,result:null,error:'Narrative choice unavailable.'};
 const next=structuredClone(s),d=next.director!,a=adapters[id];
 const lateReview=id==='other.review.3'&&d.cursor.node==='return.personal';
 const lateExit=d.cursor.node==='other.memorial'&&d.picks.at(-2)?.scene==='return.report';
 const scene=lateReview?'other.review':d.cursor.node,resume=d.cursor.resume;
 const ending=a.console==='finish'?directorEnding(d):undefined;
 d.cursor=advanceEpisode(pack,{...d.cursor,node:scene},id,()=>true,ending);
 if(lateExit)d.cursor.node='return.personal';
 if(a.combat){
  next.encounter=null;
  const rng=new Rng(next.rngState);
  startCombat(next,[],'aapa_patrol',rng);
  next.rngState=rng.state;
  d.battle={key:next.combat!.encounterKey,afterSequence:next.storyHistory.events.length,hullLostBefore:next.stats.hullLost};
  delete d.battleReport;
 }
 if(a.console==='test')d.consoleTest=next.ship.systems.bridge.integrity>=2?'passed':'failed';
 if(a.console==='restore'||a.console==='isolate'||a.console==='disable'){
  d.resolution={mode:a.console,links:a.console==='restore'?1:0,oversight:d.facts.includes('finale.oversight_confirmed'),aid:d.facts.includes('finale.aid_committed')};
 }
 if(ending){
  next.phase='ended';next.combat=null;
  next.result={outcome:'victory',ending:null,cause:null,title:'The Names We Carry',text:endingText(ending)};
 }
 for(const [k,v] of Object.entries(a.cost??{})){next.inventory[k as keyof Inventory]-=v;if(k==='supplies')next.stats.suppliesUsed+=v;}
 for(const [k,v] of Object.entries(a.gain??{})){next.inventory[k as keyof Inventory]+=v;if(k==='scrap')next.stats.scrapEarned+=v;}
 if(a.equipment==='purchase')next.equipment.cargo.wideband_scanner=(next.equipment.cargo.wideband_scanner??0)+1;
 if(a.equipment==='install'){
  next.equipment.cargo.wideband_scanner--;
  if(!next.equipment.cargo.wideband_scanner)delete next.equipment.cargo.wideband_scanner;
  next.equipment.utility='wideband_scanner';
 }
 if(a.passengers)d.passengers={count:7,status:'aboard'};
 d.facts=[...new Set([...d.facts,...(a.facts??[])])].sort();
 // Preserve the actual return destination only when this transaction consumes the suspended cursor.
 // Arun stops the test in this transaction. No playable or saved state grants live access.
 d.picks.push({scene,choice:id,...(id==='broken.decision.1'?{session:{
   id:'clinic-'+(next.storyHistory.events.length+1),participant:'Arun Dey' as const,
   scope:'single test and relay timings' as const,withdrawn:true as const
 }}:{}),...(memorialChoice(id)?{recordingId:memorialRecording(s)!.id}:{}),...(resume!==null&&d.cursor.resume===null?{resumeTo:d.cursor.node}:{})});
 next.storyHistory.events.push({sequence:next.storyHistory.events.length+1,kind:'choice',subject:scene,detail:id,turn:next.turn,node:next.nodeId});
 if(id==='gift.offer.1'||id==='vault.gift.2')next.storyHistory.events.push({sequence:next.storyHistory.events.length+1,kind:'trade',subject:id,detail:id==='gift.offer.1'?'scrap:-2,parts:2':'scrap:-2,release',turn:next.turn,node:next.nodeId});
 if(a.equipment==='purchase'||id==='gift.offer.2'||id==='mine.trade.1')next.storyHistory.events.push({sequence:next.storyHistory.events.length+1,kind:'trade',subject:a.equipment==='purchase'?'wideband_scanner':id,detail:'narrative purchase',turn:next.turn,node:next.nodeId});
 if(a.equipment==='install')next.storyHistory.events.push({sequence:next.storyHistory.events.length+1,kind:'installation',subject:'wideband_scanner',detail:'installed',turn:next.turn,node:next.nodeId});
 dispatchNarrative(next);
 return {state:next,result:a.result,error:null};
}
export function directorEnterOptional(s:GameState,id:string):GameState{
 if(!availableOptionalEpisodes(s).includes(id))throw Error('Optional episode unavailable');
 const next=structuredClone(s);
 next.director!.cursor=enterOptionalEpisode(pack,next.director!.cursor,id);
 return next;
}
/** Contract routing is derived from committed local facts, not a caller-selected result.
 * Combat routing remains disabled until a unique authored encounter binding exists. */
export function directorRouteContract(s:GameState):GameState{
 if(!s.director||!narrativeSafeStop(s)||s.director.cursor.node!=='vault.contract_gate')throw Error('Contract routing unavailable');
 const next=structuredClone(s),d=next.director!;
 const open=d.facts.includes('gift.accepted')&&!['gift.fulfilled','gift.released','gift.disputed','gift.pending_review'].some(f=>d.facts.includes(f));
 d.cursor=resolveEpisodeRoute(pack,d.cursor,open?'gift_open':'gift_closed');
 return next;
}
/** Journal coverage registry: every adapter-retained evidence/custody fact
 * must have a player-readable source/limitations entry. */
export function directorEvidenceFactIds():string[]{
 return [...new Set(Object.values(adapters).flatMap(a=>a.facts??[]).filter(f=>/^(evidence|provenance|custody)\./.test(f)))].sort();
}
export function directorProblem(d:DirectorState):string|null{
 if(!d||d.version!==1||!d.cursor||!Array.isArray(d.cursor.completed)||!Array.isArray(d.facts)||!Array.isArray(d.picks))return 'Invalid director shape';
 const nodes=new Set(pack.scenes.map(n=>n.id)),eps=new Set(pack.episodes.map(e=>e.id));
 if(!nodes.has(d.cursor.node)||(d.cursor.resume!==null&&!nodes.has(d.cursor.resume)))return 'Unknown director node';
 const ep=pack.episodes.find(e=>e.id===episodeScene(pack,d.cursor.node).episode)!;
 if(ep.optional!==(d.cursor.resume!==null))return 'Invalid optional return context';
 if(d.cursor.resume!==null&&pack.episodes.find(e=>e.id===episodeScene(pack,d.cursor.resume!).episode)?.optional)return 'Nested optional context';
 if(new Set(d.cursor.completed).size!==d.cursor.completed.length||d.cursor.completed.some(id=>!eps.has(id)))return 'Invalid completed episodes';
 const knownFacts=new Set([...Object.values(adapters).flatMap(a=>a.facts??[]),...STORY_TRAVEL_LEGS.flatMap(l=>l.fact?[l.fact]:[]),'ferryman.transfer_confirmed']);
 if(new Set(d.facts).size!==d.facts.length||d.facts.some(f=>!knownFacts.has(f)))return 'Unknown director fact';
 if(d.picks.some(p=>!p||!nodes.has(p.scene)||!episodeScene(pack,p.scene).choices.some(c=>c.id===p.choice)||!Object.hasOwn(adapters,p.choice)&&!STORY_TRAVEL_LEGS.some(l=>l.choice===p.choice)))return 'Invalid director pick';
 if(d.picks.some(p=>p.resumeTo!==undefined&&(
   episodeScene(pack,p.scene).choices.find(c=>c.id===p.choice)?.next!=='@resume'||
   !optionalWindows[episodeScene(pack,p.scene).episode]?.includes(p.resumeTo)||
   !d.cursor.completed.includes(episodeScene(pack,p.scene).episode))))return 'Invalid committed resume destination';
 if(d.passengers!==undefined&&(!d.passengers||d.passengers.count!==7||!['aboard','transferred','unconfirmed'].includes(d.passengers.status)||!d.facts.includes('ferryman.rescue_committed')))return 'Invalid passenger status';
 if(d.facts.includes('ferryman.transfer_confirmed')&&d.passengers?.status!=='transferred')return 'Invalid transfer confirmation';
 if(d.battle!==undefined&&(!d.battle||typeof d.battle.key!=='string'||!d.battle.key||!Number.isInteger(d.battle.afterSequence)||d.battle.afterSequence<0||d.cursor.node!=='shores.combat'))return 'Invalid battle binding';
 if(d.battle?.hullLostBefore!==undefined&&(!Number.isInteger(d.battle.hullLostBefore)||d.battle.hullLostBefore<0))return 'Invalid battle damage baseline';
 const report=d.battleReport;
 if(report!==undefined&&(!report||typeof report.key!=='string'||!report.key||
   !Number.isInteger(report.sequence)||report.sequence<1||!isPatrolBattleDetail(report.detail)||
   !Number.isInteger(report.hull)||!Number.isInteger(report.hullMax)||report.hull<0||report.hullMax<1||report.hull>report.hullMax||
   (report.hullDamage!==undefined&&(!Number.isInteger(report.hullDamage)||report.hullDamage<0))||
   !Array.isArray(report.lostCrewIds)||report.lostCrewIds.some(id=>typeof id!=='string'||!id)||new Set(report.lostCrewIds).size!==report.lostCrewIds.length))return 'Invalid battle report';
 if(d.consoleTest!==undefined&&!['passed','failed'].includes(d.consoleTest))return 'Invalid console test';
 if(d.resolution!==undefined&&(!d.resolution||!['restore','isolate','disable'].includes(d.resolution.mode)||d.resolution.links!==(d.resolution.mode==='restore'?1:0)||typeof d.resolution.oversight!=='boolean'||typeof d.resolution.aid!=='boolean'||!d.facts.includes('resolution.'+d.resolution.mode)))return 'Invalid resolution';
 if(episodeScene(pack,d.cursor.node).ending&&(!d.resolution||episodeScene(pack,d.cursor.node).ending!==directorEnding(d)))return 'Invalid terminal outcome';
 if(d.pendingTravel!==undefined){
  if(!d.pendingTravel)return 'Invalid pending travel';
  const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===d.pendingTravel!.choice);
  if(!leg||!episodeScene(pack,d.cursor.node).choices.some(c=>c.id===leg.choice)||d.cursor.resume||!Number.isInteger(d.pendingTravel.afterSequence)||d.pendingTravel.afterSequence<0)return 'Invalid pending travel';
 }
 return null;
}

/** Cross-record invariants for saved live AAPA expeditions. Optional historical
 * fields may be absent; a present claim must not contradict its recorded source.
 * Not a replay of the entire graph or a reconstruction of missing old history. */
export function directorPersistenceProblem(s:GameState):string|null{
 const d=s.director;
 if(!d||s.sectorId!==AAPA_SECTOR_ID)return null;
 const events=s.storyHistory.events,picks=new Set(d.picks.map(p=>p.choice));
 const testIndex=d.picks.findIndex(p=>p.choice==='broken.decision.1');
 const decisions=d.picks.filter(p=>p.choice.startsWith('broken.revoke.'));
 if(d.picks.some((p,i)=>i!==testIndex&&(p.session!==undefined||p.choice==='broken.decision.1')))return 'Unexpected clinical session';
 if(testIndex>=0){
   const session=d.picks[testIndex].session;
   const event=events.find(e=>e.kind==='choice'&&e.subject==='broken.decision'&&e.detail==='broken.decision.1');
   if(!event||!events.some(e=>e.kind==='choice'&&e.subject==='broken.entry'&&e.detail==='broken.entry.1'&&e.sequence<event.sequence)||
      !session||session.id!=='clinic-'+event.sequence||session.participant!=='Arun Dey'||
      session.scope!=='single test and relay timings'||session.withdrawn!==true||
      d.picks[testIndex-1]?.choice!=='broken.entry.1'||!d.facts.includes('broken.explanation')||
      decisions.length>1||(decisions.length===0?d.cursor.node!=='broken.revoke'||testIndex!==d.picks.length-1:
      d.picks[testIndex+1]!==decisions[0]||d.cursor.node==='broken.revoke')||
      d.facts.includes('evidence.bounded_test_trace')!==(decisions[0]?.choice==='broken.revoke.1'))return 'Invalid clinical withdrawal record';
 }else if(decisions.length||d.cursor.node==='broken.revoke')return 'Missing clinical session';
 const memorial=d.picks.filter(p=>memorialChoice(p.choice));
 if(d.picks.some(p=>p.recordingId!==undefined&&!memorialChoice(p.choice)))return 'Unexpected recording';
 if(memorial.length||d.cursor.node==='other.memorial'){
   const rec=memorialRecording(s);
   if(!rec||memorial[0]?.choice!=='other.review.3'||memorial.length>2||
      (d.cursor.node==='other.memorial')!==(memorial.length===1)||
      (memorial.length===2&&memorial[1].scene!=='other.memorial')||
      memorial.some(p=>p.recordingId!==rec.id||(p.choice==='other.memorial.2'&&!rec.share)||
        !events.some(e=>e.kind==='choice'&&e.subject===p.scene&&e.detail===p.choice&&e.sequence>rec.sequence)))
     return 'Unverified memorial recording or permission';
 }
 const registry=new Map(directorFactDependencies().map(r=>[r.id,r.producers]));
 for(const fact of d.facts){
  const producers=registry.get(fact)??[];
  const backed=producers.some(p=>p.startsWith('choice:')?picks.has(p.slice(7)):
    p.startsWith('arrival:')&&p!=='arrival:passenger-transfer'?picks.has(p.slice(8)):
    p==='arrival:passenger-transfer'?picks.has('ferryman.report.1')&&picks.has('ferryman.contact.1'):
    p==='battle:retreat'?picks.has('shores.contact.3')&&picks.has('shores.retreat.1'):false);
  if(!backed)return 'Director fact lacks committed producer: '+fact;
 }
 // A dated known scene choice must have a corresponding saved pick; older
 // undated picks remain valid (journal explicitly reports missing dates).
 for(const event of events){
  if(event.kind!=='choice'||!pack.scenes.some(scene=>scene.id===event.subject&&scene.choices.some(c=>c.id===event.detail)))continue;
  if(!d.picks.some(p=>p.scene===event.subject&&p.choice===event.detail))return 'Director history choice lacks committed pick';
 }
 if(d.facts.includes('ferryman.rescue_committed')!==!!d.passengers)return 'Passenger manifest inconsistent with rescue';
 if(d.passengers?.status==='transferred'&&!d.facts.includes('ferryman.transfer_confirmed'))return 'Confirmed passenger transfer lacks fact';
 if(d.passengers&&d.passengers.status!=='aboard'&&!picks.has('ferryman.report.1'))return 'Passenger transfer lacks committed arrival';
 const pending=d.pendingTravel;
 if(pending){
  const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===pending.choice)!;
  if(pending.afterSequence>events.length||![leg.from,leg.to].includes(s.nodeId)||picks.has(leg.choice))return 'Invalid pending travel context';
  if(s.nodeId===leg.to&&!events.some(e=>e.sequence>pending.afterSequence&&e.kind==='travel'&&e.subject===leg.to&&e.node===leg.to&&e.detail===AAPA_SECTOR_ID))return 'Pending arrival lacks new travel record';
 }
 const battle=d.battle,report=d.battleReport;
 if(battle){
  if(!picks.has('shores.contact.3')||battle.afterSequence>events.length)return 'Invalid saved patrol binding';
  if(s.combat&&(s.combat.encounterKey!==battle.key||s.combat.enemy.defId!=='aapa_patrol'))return 'Patrol binding does not match active combat';
  if(battle.hullLostBefore!==undefined&&battle.hullLostBefore>s.stats.hullLost)return 'Invalid patrol damage baseline';
  if(!s.combat&&!events.some(e=>e.sequence>battle.afterSequence&&e.kind==='battle'&&e.subject===battle.key&&isPatrolBattleDetail(e.detail)))return 'Patrol binding lacks active combat or recorded outcome';
 }
 if(s.combat?.enemy.defId==='aapa_patrol'&&!battle)return 'Active patrol lacks director binding';
 if(report){
  const event=events[report.sequence-1],start=events.find(e=>e.kind==='choice'&&e.subject==='shores.contact'&&e.detail==='shores.contact.3');
  if(!picks.has('shores.contact.3')||!event||event.kind!=='battle'||event.subject!==report.key||event.detail!==report.detail||event.sequence!==report.sequence||
    (start&&start.sequence>=report.sequence)||(battle&&(battle.key!==report.key||report.sequence<=battle.afterSequence))||s.combat)return 'Patrol report does not match recorded outcome';
  if(report.hullDamage!==undefined&&report.hullDamage>s.stats.hullLost)return 'Patrol report damage exceeds recorded hull loss';
  if(report.lostCrewIds.some(id=>!events.some(e=>e.kind==='death'&&e.subject===id&&e.detail==='dead'&&e.sequence<=report.sequence&&(!start||e.sequence>start.sequence))))return 'Patrol report casualty lacks recorded death';
 }
 const resolutionFacts=d.facts.filter(f=>f.startsWith('resolution.'));
 if(resolutionFacts.length!==(d.resolution?1:0))return 'Resolution state inconsistent with committed fact';
 if(d.resolution){
  if(d.resolution.mode==='restore'&&d.consoleTest!=='passed')return 'Restoration lacks passed console test';
  if(d.resolution.oversight!==d.facts.includes('finale.oversight_confirmed')||d.resolution.aid!==d.facts.includes('finale.aid_committed'))return 'Resolution commitments inconsistent with retained facts';
 }
 if(d.consoleTest!==undefined&&!picks.has('finale.decision.1'))return 'Console test lacks committed choice';
 const terminal=episodeScene(pack,d.cursor.node).ending;
 if(terminal&&(s.phase!=='ended'||s.result?.outcome!=='victory'||!picks.has('return.personal.1')))return 'Terminal story lacks committed expedition conclusion';
 if(s.result?.outcome==='victory'&&!terminal)return 'Expedition victory lacks terminal story';
 return null;
}

/** A departure choice authorises the existing Navigate screen; it does not move the ship. */
export function directorTravelChoice(s:GameState):{id:string;destination:string}|null{
 const d=s.director;
 if(!d||s.sectorId!==AAPA_SECTOR_ID||d.pendingTravel||d.cursor.resume||!narrativeSafeStop(s))return null;
 const leg=STORY_TRAVEL_LEGS.find(l=>l.from===s.nodeId&&episodeScene(pack,d.cursor.node).choices.some(c=>c.id===l.choice));
 return leg?{id:leg.choice,destination:leg.to}:null;
}
export function directorDepart(s:GameState,id:string):GameState{
 if(directorTravelChoice(s)?.id!==id)throw Error('Departure unavailable');
 const next=structuredClone(s);
 next.director!.pendingTravel={choice:id,afterSequence:s.storyHistory.events.length};
 return next;
}
/** Only an authorised destination is reachable while this campaign is active. */
export function directorJumpProblem(s:GameState,to:string):string|null{
 if(s.sectorId!==AAPA_SECTOR_ID)return null;
 const pending=s.director?.pendingTravel;
 const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===pending?.choice);
 return leg&&leg.from===s.nodeId&&leg.to===to?null:'Complete the current story and authorise departure first.';
}
/** Reducer-only: safe arrival after a new recorded travel event. Dock encounters can
 * delay arrival until LEAVE; the saved pending leg survives that interruption. */
export function directorArrive(s:GameState):void{
 const d=s.director,pending=d?.pendingTravel;
 if(!d||!pending||s.sectorId!==AAPA_SECTOR_ID||!narrativeSafeStop(s))return;
 const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===pending.choice);
 if(!leg||s.nodeId!==leg.to)return;
 const arrived=s.storyHistory.events.some(e=>e.sequence>pending.afterSequence&&e.kind==='travel'&&e.subject===leg.to&&e.detail===AAPA_SECTOR_ID);
 if(!arrived)return;
 const scene=d.cursor.node;
 d.cursor=advanceEpisode(pack,d.cursor,leg.choice,()=>true);
 d.picks.push({scene,choice:leg.choice});
 if(leg.fact)d.facts=[...new Set([...d.facts,leg.fact])].sort();
 if(leg.to==='aapa:supply'&&d.passengers?.status==='aboard'){
  const safe=s.ship.hull>=10&&s.ship.oxygen>=5&&s.ship.systems.life_support.integrity>0&&s.ship.systems.life_support.power>0&&s.ship.systems.cargo.integrity>0;
  d.passengers.status=safe?'transferred':'unconfirmed';
  if(safe)d.facts=[...new Set([...d.facts,'ferryman.transfer_confirmed'])].sort();
 }
 delete d.pendingTravel;
}

/** Resolution is frozen at commit, not recomputed from later journal facts. */
export function directorEnding(d:DirectorState):CommittedRoute|undefined{
 const r=d.resolution;
 if(!r)return undefined;
 return r.mode==='restore'?(r.oversight?'restore_independent':'restore_limited'):r.mode==='isolate'?(r.aid?'isolate_cooperative':'isolate_solitary'):'disable';
}
export function endingText(id:CommittedRoute):string{
 switch(id){
 case 'restore_independent':return 'One tested link carries traffic. Independent civilian and technical reviewers hold the test record. Two links remain isolated.';
 case 'restore_limited':return 'One tested link is operational. Further tests and oversight are unresolved.';
 case 'isolate_cooperative':return 'All links remain isolated. Carriers and receiving communities have agreed a future supply route; deliveries are not yet confirmed.';
 case 'isolate_solitary':return 'The gateways remain silent. Communities must arrange their own passage. The archive remains isolated for future review.';
 case 'disable':return 'The faulty index has stopped. The gateways remain isolated. Subsystem-only records not independently exported are lost.';
 default:throw Error('Not an ending');
 }
}
/** Match only the battle started by the authored defence choice; no unrelated victories. */
export function directorBattleArrive(s:GameState):void{
 const d=s.director,b=d?.battle;
 if(!d||!b||s.combat||s.result||!narrativeSafeStop(s))return;
 const event=s.storyHistory.events.find(e=>e.sequence>b.afterSequence&&e.kind==='battle'&&e.subject===b.key&&['victory','retreat'].includes(e.detail));
 if(!event)return;
 d.cursor=resolveEpisodeRoute(pack,d.cursor,event.detail==='victory'?'victory':'retreat');
 if(event.detail==='retreat'&&s.nodeId==='aapa:vault'){
  // Retreat uses the normal travel engine and has already paid for the onward leg.
  d.facts=[...new Set([...d.facts,'shores.neutral'])].sort();
  d.cursor=advanceEpisode(pack,d.cursor,'shores.retreat.1',()=>true);
  d.picks.push({scene:'shores.retreat',choice:'shores.retreat.1'});
  d.cursor=advanceEpisode(pack,d.cursor,'shores.exit.1',()=>true);
  d.picks.push({scene:'shores.exit',choice:'shores.exit.1'});
 }
 delete d.battle;
}

function isPatrolBattleDetail(detail:string):detail is PatrolBattleReport['detail']{
 return ['victory','retreat','defeat:hull','defeat:crew','defeat:stranded'].includes(detail);
}
/** Take the report at the committed resolution, before later repairs or story choices.
 * Old saves lacking the optional start counter get a hull reading, not invented damage.
 * Existing route handling remains unchanged, including terminal defeat and safe-stop guards. */
export function recordDirectorBattleReport(before:GameState,after:GameState):void{
 const d=after.director,b=before.director?.battle,c=before.combat;
 if(!d||!b||!c||before.phase!=='combat'||before.director?.cursor.node!=='shores.combat'||
    b.key!==c.encounterKey||c.enemy.defId!=='aapa_patrol'||d.battle?.key!==b.key||after.combat||d.battleReport)return;
 const event=after.storyHistory.events.find(e=>e.sequence>before.storyHistory.events.length&&e.sequence>b.afterSequence&&
   e.kind==='battle'&&e.subject===b.key&&isPatrolBattleDetail(e.detail));
 if(!event||!isPatrolBattleDetail(event.detail))return;
 d.battleReport={key:b.key,sequence:event.sequence,detail:event.detail,hull:after.ship.hull,hullMax:after.ship.hullMax,
   ...(b.hullLostBefore!==undefined?{hullDamage:Math.max(0,after.stats.hullLost-b.hullLostBefore)}:{}),
   lostCrewIds:[...new Set(after.storyHistory.events.filter(e=>e.kind==='death'&&e.detail==='dead'&&e.sequence>b.afterSequence&&e.sequence<=event.sequence).map(e=>e.subject))]};
}
