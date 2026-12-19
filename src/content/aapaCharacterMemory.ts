import type {GameState} from '../engine/types';
import {AAPA_SECTOR_ID} from './aapaRoute';

type MemoryRule={
 scene:string;node:string;speaker:string;facts:readonly string[];
 // Each ordered stage accepts only an actual committed choice from that stage.
 stages:readonly (readonly string[])[];line:string;
};
const rules:readonly MemoryRule[]=[
 {scene:'other.entry',node:'aapa:registry',speaker:'Jo',facts:['lotus.completed','lotus.care_provided'],
  stages:[['lotus.clinic.1'],['lotus.end.1']],
  line:'Jo: At the clinic you made room for someone to be cared for before asking for answers. I would like us to do the same here.'},
 {scene:'other.entry',node:'aapa:registry',speaker:'Jo',facts:['lotus.completed','lotus.comparison_consented'],
  stages:[['lotus.clinic.2'],['lotus.end.1']],
  line:'Jo: Remember our clinic comparison? Permission to compare two records was not permission to publish them. The same distinction matters here.'},
 {scene:'other.entry',node:'aapa:registry',speaker:'Jo',facts:['lotus.completed'],
  stages:[['lotus.clinic.3'],['lotus.end.1']],
  line:'Jo: We left the patient in my care at the clinic. We did not need an answer from her then. We do not need to impose one here.'},
 {scene:'vault.gift',node:'aapa:vault',speaker:'Ren',facts:['gift.accepted','gift.completed'],
  stages:[['gift.offer.1'],['gift.delivery.1'],['gift.end.1']],
  line:'Ren: I remember the discounted parts at the supply berth, Captain. We put the limits in writing. I am asking for that technical trace, not a person’s history.'},
 {scene:'finale.review',node:'aapa:controller',speaker:'LANTERN',facts:['evidence.isolation_report','console.acknowledged'],
  stages:[['vault.arrival.1','vault.arrival.2','vault.arrival.3'],['finale.approach.1','finale.approach.2']],
  line:'LANTERN: The report retained at the archive was my earlier request for independent review. Your acknowledgement is not a finding of cause.'},
 {scene:'finale.aid',node:'aapa:controller',speaker:'Voss',facts:['contact.voss','finale.oversight_confirmed'],
  stages:[['call.berth.2'],['finale.review.1']],
  line:'Voss, review acknowledgement: I sent you the paper manifest before departure. I will review how records are used, not decide who a person is.'},
 {scene:'finale.decision',node:'aapa:controller',speaker:'Rima',facts:['contact.mine_aid_offer','finale.aid_committed'],
  stages:[['mine.trade.2'],['finale.aid.1']],
  line:'Rima, carrier acknowledgement: The berth we discussed is now committed to the voluntary route. We still have to make the first delivery.'},
 {scene:'return.report',node:'aapa:controller',speaker:'Bell',facts:['evidence.dispatch_receipt'],
  stages:[['call.berth.1']],
  line:'Bell: I handed you that original allocation before you departed. Include what you established about the dispatch, not what it seemed to predict.'},
 {scene:'return.report',node:'aapa:controller',speaker:'Bell',facts:['contact.voss'],
  stages:[['call.berth.2']],
  line:'Bell: You asked for civilian records at the briefing. Keep independent testimony distinct from the controller’s findings when you send the report.'},
 {scene:'return.report',node:'aapa:controller',speaker:'Bell',facts:[],
  stages:[['call.berth.3']],
  line:'Bell: We agreed to investigate before arguing about the timestamp. Now tell me what the expedition actually established.'}
];

/** Fact-reader inventory; choices without a fact are independently history-bound. */
export function characterMemoryFactIds():string[]{
 return [...new Set(rules.flatMap(r=>r.facts))].sort();
}

/** Match both ordered saved picks and ordered committed history events. This is
 * dialogue presentation, not a new memory store, relationship score or permission. */
function remembered(s:GameState,rule:MemoryRule):boolean{
 const d=s.director!;
 if(!rule.facts.every(f=>d.facts.includes(f)))return false;
 let pickIndex=-1,sequence=0;
 for(const stage of rule.stages){
  const next=d.picks.findIndex((p,i)=>i>pickIndex&&stage.includes(p.choice)&&p.scene===p.choice.slice(0,p.choice.lastIndexOf('.')));
  if(next<0)return false;
  const p=d.picks[next];
  const event=s.storyHistory.events.find(e=>e.sequence>sequence&&e.kind==='choice'&&e.subject===p.scene&&e.detail===p.choice);
  if(!event)return false;
  pickIndex=next;sequence=event.sequence;
 }
 return true;
}

/** Only authored recurring speakers at their current scene, or an explicit
 * acknowledgement already committed by the reducer. No inferred live contact. */
export function aapaCharacterMemoryLines(s:GameState):string[]{
 const d=s.director;
 if(!d||s.sectorId!==AAPA_SECTOR_ID||s.phase!=='bridge'||s.result||s.combat||d.pendingTravel)return [];
 const matched=rules.filter(r=>r.scene===d.cursor.node&&r.node===s.nodeId&&remembered(s,r));
 // Suppress competing memories if an inconsistent imported save claims both paths.
 return matched.filter(r=>matched.filter(m=>m.speaker===r.speaker).length===1).map(r=>r.line);
}
