import type {GameState} from '../engine/types';
import {CONVERSATIONS} from './narrativeCrew';
import {safeStopProblem,trustOf} from '../engine/stories';

type Beat = readonly [string,string];
const exchanges: Record<string, readonly Beat[]> = {
 'ferryman.contact': [
  ['mara','I keep coming back to the seventh person. Which berth do we tell them is empty?'],
  ['nia','None. Ask for seven voices on the channel. I’ll count with you.'],
 ],
 'labyrinth.entry': [
  ['ivo','When a door sticks, everyone watches the motor. I watch the people waiting for it to open.'],
  ['mara','How long would you give it?'],
  ['ivo','Depends which side of the door I’m on.'],
 ],
 'other.entry': [
  ['sana','I put little crosses on my charts where someone has given me directions.'],
  ['mara','What happens when two people disagree?'],
  ['sana','Two crosses. You’d be surprised how often I need both.'],
 ],
 'shores.contact': [
  ['nia','Give me a clear order if this goes wrong. I won’t guess who you want protected.'],
  ['mara','Can you keep the way out in sight?'],
  ['nia','Already looking.'],
 ],
 'vault.arrival': [
  ['ivo','Paper would be nice. Two copies, in different pockets.'],
  ['nia','Whose pockets?'],
  ['ivo','That’s the part I was hoping you’d worked out.'],
 ],
 'finale.approach': [
  ['mara','I can plot the way back. I keep leaving room on the chart for a second ship.'],
  ['nia','Leave it there.'],
 ],
};


// Only the immediately preceding decision can cue a reply. The destination
// matters because several different routes converge on the same scene.
type Reaction = readonly [scene:string, first:string, second:string, prompt:string,
  neutral:string, trusting:string, wary:string];
const reactions:Record<string,Reaction>={
 'ferryman.contact.3':['ferryman.report','ivo','mara',
  'The rack’s secure. I can still hear them through the deck speaker.',
  'Leave it on. We’re still in range.',
  'Come up here, Ivo. We’ll listen together.',
  'I heard you the first time. Leave the channel open.'],
 'ferryman.contact.4':['ferryman.report','mara','nia',
  'I read the position back twice. Why do I want to send it again?',
  'Because nobody’s said they can see them yet.',
  'You got every digit right. I wrote them down with you.',
  'Give me the numbers. I want to check them myself.'],
 'labyrinth.workers.1':['labyrinth.audit','ivo','mara',
  'I caught my knuckles getting that spare out of the locker.',
  'There’s a dressing in the helm kit.',
  'Hold still. You can fly while I wrap it.',
  'Get that cleaned up before you touch my controls.'],
 'labyrinth.workers.2':['labyrinth.audit','mara','ivo',
  'The tug gave us a time. I’ve marked it on the clock.',
  'I’ll keep the hatch frequency open until then.',
  'Get some tea. I’ll call you the second I hear a seal.',
  'I’m keeping my own watch until that hatch is secure.'],
 'labyrinth.workers.3':['labyrinth.audit','ivo','mara',
  'Every time I turn a page I hear Edda saying they’re still in there.',
  'Keep her channel beside the shift book.',
  'Read the names to me. I’ll take half the list.',
  'Then keep her on the speaker. I’m tired of getting summaries.'],
 'other.entry.1':['other.review','nia','mara',
  'There’s a box marked identity confirmed. I left it empty.',
  'Good. We only have permission to record the discrepancy.',
  'I knew you’d spot that. I nearly ticked it myself.',
  'Show me the report before it goes anywhere.'],
 'other.entry.2':['other.review','mara','nia',
  'I can put those papers in date order. That’s as far as I get.',
  'That’s as far as the dates take us.',
  'I’ll sit with you when you tell them. They’ll want a better answer.',
  'Then stop there. Don’t put a name in the gap.'],
 'other.entry.3':['other.review','nia','mara',
  'Jo’s keeping the file. What do I put in our log?',
  'That we asked, and left it with her.',
  'You always find a way to say just enough. I’d trust your wording.',
  'Just the handover. Leave your guesses out of it.'],
 'shores.contact.1':['shores.exit','mara','nia',
  'The escort keeps matching my course changes down to the decimal.',
  'I’ll watch their range. You keep us steady.',
  'Try that little drift you do when you want someone to back off.',
  'No sudden turns, please. I’d like a little warning this time.'],
 'shores.contact.4':['shores.exit','nia','mara',
  'I lost the courier behind the patrol. Can you see it?',
  'No. Put the time we lost sight of it in the log.',
  'No. Bring your chair over. We can check the last sweep together.',
  'No. Don’t put me down as a witness to anything after that.'],
 'vault.report.1':['vault.dispatch','ivo','mara',
  'I ran the comparison with invented names. I still caught myself looking for ours.',
  'I did that with the dispatch list.',
  'I looked for yours first. Don’t tell anyone.',
  'Keep our names out of the next run, too.'],
 'vault.report.2':['vault.dispatch','mara','ivo',
  'I never thought I’d be grateful for a broker’s paperwork.',
  'They keep good time when they’re billing by the minute.',
  'You owe me a coffee. I said that receipt would earn its keep.',
  'I’d still check their clock against ours.'],
 'vault.report.3':['vault.dispatch','ivo','mara',
  'I’ve copied the report. The space for an independent check is still blank.',
  'Leave it blank. We can tell Bell what we actually saw.',
  'Put my name beside yours on the copy. I’ll help explain the gap.',
  'Keep it that way. I won’t sign off on a test we didn’t run.'],
};

function reaction(s:GameState):readonly Beat[]|undefined{
 const d=s.director;
 const last=d?.picks.at(-1);
 if(!d||!last||last.scene!==last.choice.slice(0,last.choice.lastIndexOf('.')))return;
 const entry=reactions[last.choice];
 if(!entry||entry[0]!==d.cursor.node)return;
 const [,first,second,prompt,neutral,trusting,wary]=entry;
 const trust=trustOf(s,first,second);
 return [[first,prompt],[second,trust>0?trusting:trust<0?wary:neutral]];
}

/** One appearance per scene in the transmission sequence. Paging and revisiting
 * are deliberate rereads. Never record a decision or consume an opportunity. */
export function crewExchange(s:GameState):string[]{
 const d=s.director;
 if(!d||s.sectorId!=='aapa_corridor'||d.pendingTravel||safeStopProblem(s))return [];
 const scene=d.cursor.node;
 let beats=reaction(s)??exchanges[scene];
 if(scene==='call.depart'){
  const burn=CONVERSATIONS.find(c=>c.id==='n01_n04_conv_mara_ivo_01');
  if(!burn||s.ship.systems.engines.integrity<3)return [];
  beats=burn.lines.map(l=>[l.crew??'',l.text] as const);
 }
 if(!beats?.length)return [];
 const speakers=new Map(s.crew.filter(c=>c.status==='ok'&&c.hp>0).map(c=>[c.id,c.name]));
 if(beats.some(([id])=>!speakers.has(id)))return [];
 return beats.map(([id,line])=>speakers.get(id)+': '+line);
}
