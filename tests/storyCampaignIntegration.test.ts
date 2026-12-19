import {describe,it,expect} from 'vitest';
import {newGame,resolve} from '../src/engine/game';
import {availableDirectorChoices,directorEnding} from '../src/engine/storyDirector';
import {validateState,wrap,unwrap} from '../src/storage/save';
import {AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES,aapaEndingLines} from '../src/content/aapaDialogue';
import {endingPending,endingIds} from './fixtures/aapaEnding';

describe('SG07 complete expedition through public reducer',()=>{
 for(const ending of endingIds)
  it('reaches '+ending+' without editing state, validating every save and presents the committed ending',()=>{
   const pending=endingPending(ending);
   expect(pending.director!.cursor.node).toBe('return.personal');
   expect(aapaEndingLines(pending)).toEqual([]);
   const before=structuredClone(pending);
   const r=resolve(pending,{type:'DIRECTOR_CHOOSE',choiceId:'return.personal.1'});
   expect(r.error).toBeNull();expect(validateState(r.state)).toBeNull();
   const loaded=unwrap(wrap(r.state));expect(loaded.error).toBeNull();
   const s=loaded.state!;
   expect(s.phase).toBe('ended');expect(s.result?.outcome).toBe('victory');
   expect(directorEnding(s.director!)).toBe(ending);
   expect(s.director!.cursor.node).toBe('return.'+ending);
   expect(s.stats.jumps).toBe(7);expect(s.stats).toEqual(pending.stats);
   expect(s.inventory).toEqual(pending.inventory);expect(pending).toEqual(before);
   const expected=[AAPA_CHOICE_RESPONSES['return.personal.1'].line,...AAPA_DIALOGUE['return.'+ending]];
   expect(aapaEndingLines(s)).toEqual(expected);
   expect(expected.at(-1)).toContain('Other names are still being written down.');
   for(const other of endingIds.filter(e=>e!==ending))expect(expected).not.toContain(AAPA_DIALOGUE['return.'+other][0]);
   const snapshot=structuredClone(s);aapaEndingLines(s).pop();
   expect(aapaEndingLines(s)).toEqual(expected);expect(s).toEqual(snapshot);
   expect(resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'return.personal.1'}).state).toBe(s);
   const wrong=structuredClone(s);wrong.director!.cursor.node='return.'+endingIds.find(e=>e!==ending)!;
   expect(aapaEndingLines(wrong)).toEqual([]);
   const noPick=structuredClone(s);noPick.director!.picks.pop();
   expect(aapaEndingLines(noPick)).toEqual([]);
   const noHistory=structuredClone(s);noHistory.storyHistory.events=noHistory.storyHistory.events.filter(e=>e.detail!=='return.personal.1');
   expect(aapaEndingLines(noHistory)).toEqual([]);
   const defeat=structuredClone(s);defeat.result!.outcome='defeat';
   expect(aapaEndingLines(defeat)).toEqual([]);
  });
 it('cannot apply narrative actions to legacy runs',()=>{
  const s=newGame({seed:42,difficulty:'standard',mode:'slice'});
  expect(resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:'call.berth.3'}).state).toBe(s);
 });
 it('unapproved jump is rejected before expenditure',()=>{
  const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
  expect(availableDirectorChoices(s).length).toBe(3);
  const r=resolve(s,{type:'JUMP',to:'aapa:courier'});
  expect(r.error).not.toBeNull();expect(r.state).toBe(s);
 });
});
