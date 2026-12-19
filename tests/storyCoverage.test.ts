import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { AAPA_DIALOGUE, AAPA_CHOICE_RESPONSES, aapaMissionLines } from '../src/content/aapaDialogue';
import { AAPA_EPISODES as pack, auditEpisodePack } from '../src/engine/episodeGraph';
import { availableDirectorChoices, directorImplementedChoiceIds } from '../src/engine/storyDirector';
import { newGame, resolve } from '../src/engine/game';
import { wrap, unwrap } from '../src/storage/save';

type Response = {next:string;line:string};
type Baseline = {
  episodeIds:string[];
  sceneMinimumLines:Record<string,number>;
  mappedChoices:Record<string,{scene:string;next:string;sourceMatch:string}>;
  unmappedChoices:Record<string,string>;
};
const baseline:Baseline=JSON.parse(readFileSync(new URL('../docs/aapa/story-runtime-baseline.json',import.meta.url),'utf8'));
const choices=pack.scenes.flatMap(s=>s.choices.map(c=>({...c,scene:s.id})));
const sceneIds=new Set(pack.scenes.map(s=>s.id));
const byId=new Map(choices.map(c=>[c.id,c]));

function audit(dialogue:Record<string,string[]>,responses:Record<string,Response>):string[]{
  const errors=[...auditEpisodePack(pack)];
  for(const id of baseline.episodeIds)if(!pack.episodes.some(e=>e.id===id))errors.push('Missing episode '+id);
  for(const [id,min] of Object.entries(baseline.sceneMinimumLines)){
    if(!sceneIds.has(id)||!Object.hasOwn(dialogue,id)||(dialogue[id]?.length??0)<min)errors.push('Lost dialogue '+id);
  }
  for(const id of sceneIds){
    if(!Object.hasOwn(baseline.sceneMinimumLines,id))errors.push('Unclassified scene '+id);
    if(!Object.hasOwn(dialogue,id))errors.push('Missing dialogue entry '+id);
  }
  for(const [id,lines] of Object.entries(dialogue)){
    if(!sceneIds.has(id)||!lines.every(l=>typeof l==='string'&&l.trim().length>0))errors.push('Invalid dialogue '+id);
  }
  for(const [id,entry] of Object.entries(baseline.mappedChoices)){
    if(!Object.hasOwn(responses,id))errors.push('Lost response '+id);
    if(byId.get(id)?.scene!==entry.scene||byId.get(id)?.next!==entry.next)errors.push('Changed baseline transition '+id);
  }
  for(const [id,response] of Object.entries(responses)){
    if(!byId.has(id)||response.next!==byId.get(id)?.next||(!sceneIds.has(response.next)&&!['@resume','@ending'].includes(response.next))||!response.line.trim())errors.push('Invalid response '+id);
    if(!Object.hasOwn(baseline.mappedChoices,id))errors.push('Unclassified mapping '+id);
  }
  for(const [id,reason] of Object.entries(baseline.unmappedChoices)){
    if(!byId.has(id)||Object.hasOwn(responses,id)||!reason.trim()||Object.hasOwn(baseline.mappedChoices,id))errors.push('Stale exclusion '+id);
  }
  for(const c of choices)if(!Object.hasOwn(baseline.mappedChoices,c.id)&&!Object.hasOwn(baseline.unmappedChoices,c.id))errors.push('Unclassified choice '+c.id);
  return errors;
}

describe('STORY03 BASE AAPA narrative mapping regression',()=>{
  it('inventories every scene and choice, preserves mapped IDs and reports gaps',()=>{
    const errors=audit(AAPA_DIALOGUE,AAPA_CHOICE_RESPONSES);
    const mapped=choices.filter(c=>Object.hasOwn(AAPA_CHOICE_RESPONSES,c.id));
    const report={
      scope:'Static source mapping only; rendered/spoken/reachable coverage not inferred',
      episodes:pack.episodes.length,scenes:pack.scenes.length,choices:choices.length,
      nonemptyDialogueScenes:pack.scenes.filter(s=>AAPA_DIALOGUE[s.id]?.length).length,
      dialogueLines:Object.values(AAPA_DIALOGUE).reduce((n,l)=>n+l.length,0),
      mappedChoices:mapped.length,
      literalAuthoredSubstring:mapped.filter(c=>c.authored.includes(AAPA_CHOICE_RESPONSES[c.id].line)).length,
      mappings:mapped.map(c=>({id:c.id,scene:c.scene,next:AAPA_CHOICE_RESPONSES[c.id].next})),
      unmapped:choices.filter(c=>!Object.hasOwn(AAPA_CHOICE_RESPONSES,c.id)).map(c=>({id:c.id,scene:c.scene,next:c.next,reason:baseline.unmappedChoices[c.id]??'unclassified'})),
      errors,
    };
    if(process.env.STORY_COVERAGE_REPORT)writeFileSync(process.env.STORY_COVERAGE_REPORT,JSON.stringify(report,null,2)+'\n');
    expect(errors).toEqual([]);
    expect(Object.keys(AAPA_CHOICE_RESPONSES).sort()).toEqual(directorImplementedChoiceIds());
  });
  it('detects deleted response, broken destination and lost dialogue',()=>{
    const [id,response]=Object.entries(AAPA_CHOICE_RESPONSES)[0];
    const removed={...AAPA_CHOICE_RESPONSES};delete removed[id];
    expect(audit(AAPA_DIALOGUE,removed)).toContain('Lost response '+id);
    expect(audit(AAPA_DIALOGUE,{...AAPA_CHOICE_RESPONSES,[id]:{...response,next:'missing'}})).toContain('Invalid response '+id);
    const scene=Object.keys(AAPA_DIALOGUE).find(s=>AAPA_DIALOGUE[s].length>0)!;
    expect(audit({...AAPA_DIALOGUE,[scene]:[]},AAPA_CHOICE_RESPONSES)).toContain('Lost dialogue '+scene);
  });
  for(const [id,response] of Object.entries(AAPA_CHOICE_RESPONSES)){
    if(['@resume','@ending'].includes(response.next))continue; // Dynamic destinations are exercised by real reducer tests.
    it('only prepends committed matching response '+id,()=>{
      const ordinary=AAPA_DIALOGUE[response.next]??[];
      expect(aapaMissionLines(response.next,[])).toEqual(ordinary);
      expect(aapaMissionLines(response.next,[{choice:id}])).toEqual([response.line,...ordinary]);
      expect(aapaMissionLines(response.next,[{choice:id},{choice:'unmapped-test-choice'}])).toEqual(ordinary);
      const other=pack.scenes.find(s=>s.id!==response.next)!.id;
      expect(aapaMissionLines(other,[{choice:id}])).toEqual(AAPA_DIALOGUE[other]??[]);
      const copy=aapaMissionLines(response.next,[{choice:id}]);copy.pop();
      expect(aapaMissionLines(response.next,[{choice:id}])).toEqual([response.line,...ordinary]);
    });
  }
  it('keeps unsupported choices explicitly unavailable, even at their source scenes',()=>{
    const excluded=Object.entries(baseline.unmappedChoices);
    expect(excluded).toHaveLength(8);
    for(const [id,reason] of excluded){
      expect(reason).toBe('unimplemented-adapter');
      const def=byId.get(id)!;
      // Deliberately stage the authored source for negative testing only; not a reachability claim.
      const s=newGame({seed:42,difficulty:'story',mode:'aapa'});
      s.director!.cursor.node=def.scene;
      if(def.scene.startsWith('broken.'))s.director!.cursor.resume='other.exit';
      const snapshot=structuredClone(s);
      expect(availableDirectorChoices(s).map(c=>c.id)).not.toContain(id);
      const r=resolve(s,{type:'DIRECTOR_CHOOSE',choiceId:id});
      expect(r.error).not.toBeNull();expect(r.state).toBe(s);
      expect(s).toEqual(snapshot);
    }
  });
  for(const choiceId of ['call.berth.1','call.berth.2','call.berth.3']){
    it('real reducer, rejection and reload: '+choiceId,()=>{
      const start=newGame({seed:42,difficulty:'story',mode:'aapa'});
      const rejected=resolve(start,{type:'DIRECTOR_CHOOSE',choiceId:'finale.decision.1'});
      expect(rejected.error).not.toBeNull();
      expect(rejected.state.director!.picks).toEqual([]);
      const result=resolve(start,{type:'DIRECTOR_CHOOSE',choiceId});
      expect(result.error).toBeNull();
      const loaded=unwrap(wrap(result.state));
      expect(loaded.error).toBeNull();
      const d=loaded.state!.director!;
      expect(d.cursor.node).toBe('call.depart');
      expect(d.picks).toEqual([{scene:'call.berth',choice:choiceId}]);
      expect(aapaMissionLines(d.cursor.node,d.picks)[0]).toBe(AAPA_CHOICE_RESPONSES[choiceId].line);
      expect(start.director!.picks).toEqual([]);
    });
  }
});
