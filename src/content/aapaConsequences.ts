import type {GameState} from '../engine/types';
import {AAPA_SECTOR_ID} from './aapaRoute';

/** Earlier choices affect later decision context, not permission, live capability or rewards.
 * The fact, original committed pick and matching history event must all agree. */
const rules=[
 {scene:'other.entry',node:'aapa:registry',fact:'asha.privacy_respected',choice:'ferryman.passenger.2',group:'passenger',
  line:'Readout: You offered Asha shelter without questioning. That decision grants no consent to share her records or proof of her present whereabouts.'},
 {scene:'vault.arrival',node:'aapa:vault',fact:'shores.audit_shared',choice:'shores.hearing.1',group:'hearing',
  line:'Readout: The crossing hearing received the authorised non-personal audit. The record does not establish anyone’s identity; an offline comparison remains a separate step.'},
 {scene:'vault.arrival',node:'aapa:vault',fact:'shores.accounts_recorded',choice:'shores.hearing.2',group:'hearing',
  line:'Readout: You recorded both accounts at the crossing without judgement. The archive report is separate evidence; neither account is proven.'},
 {scene:'vault.report',node:'aapa:vault',fact:'contract.diagnostics_only',choice:'golden.contract.1',group:'contract',
  line:'Readout: The earlier broker agreement covers diagnostic traces only. The offline test does not authorise personal memory access or remote intervention.'},
 {scene:'vault.report',node:'aapa:vault',fact:'contract.services_declined',choice:'golden.contract.2',group:'contract',
  line:'Readout: You declined additional broker services. Keeping the archive report is still an option; no broker access or service commitment is implied.'},
 {scene:'vault.report',node:'aapa:vault',fact:'golden.hardware_installed',choice:'golden.install.1',group:'hardware',
  line:'Readout: The scanner was installed earlier. To run a diagnostic comparison it must still be installed, powered and functioning now.'},
 {scene:'vault.report',node:'aapa:vault',fact:'golden.hardware_purchased',choice:'golden.offer.1',group:'hardware',
  line:'Readout: You purchased diagnostic hardware earlier. A purchase alone cannot establish that the scanner is ready for an offline test.'},
 {scene:'vault.copy',node:'aapa:vault',fact:'other.privacy_respected',choice:'other.entry.3',group:'privacy',
  line:'Readout: You respected the registry subject’s privacy. Preserve only authorised non-personal material; private identity records are not part of this permission.'}
] as const;

/** Detached IDs for the persistent-state inventory regression. */
export function earlierDecisionFactIds():string[]{return rules.map(r=>r.fact).sort();}

/** One short transmission per decision topic, always at its later authored scene.
 * Mutually exclusive contradictory records are suppressed; a purchase and a
 * subsequent installation are compatible, with the installation reminder preferred. */
export function aapaEarlierDecisionLines(s:GameState):string[]{
 const d=s.director;
 if(!d||s.sectorId!==AAPA_SECTOR_ID||s.phase!=='bridge'||s.result||s.combat||d.pendingTravel)return [];
 const matched=rules.filter(r=>r.scene===d.cursor.node&&r.node===s.nodeId&&d.facts.includes(r.fact)&&
  d.picks.some(p=>p.choice===r.choice&&p.scene===r.choice.slice(0,r.choice.lastIndexOf('.')))&&
  s.storyHistory.events.some(e=>e.kind==='choice'&&e.detail===r.choice&&e.subject===r.choice.slice(0,r.choice.lastIndexOf('.'))));
 const lines:string[]=[];
 for(const group of new Set(matched.map(r=>r.group))){
  const options=matched.filter(r=>r.group===group);
  if(options.length===1||group==='hardware')lines.push(options[0].line);
 }
 return lines;
}
