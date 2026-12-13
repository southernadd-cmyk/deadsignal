/** SG01/02: deterministic, finite narrative graph. No game state mutation or UI dependency. */
export type StoryAct = 1|2|3|4|5|6|7|8;
export interface StoryCondition {
  all?: string[];
  any?: string[];
  none?: string[];
}
export interface StoryChoice {
  id: string;
  label: string;
  preview: string;
  result: string;
  requires?: StoryCondition;
  set?: string[];
  clear?: string[];
  next: string;
}
export interface StoryNode {
  id: string;
  title: string;
  act: StoryAct;
  episode: string;
  text: string;
  choices: StoryChoice[];
  ending?: string;
}
export interface StoryGraph {
  version: 1;
  id: string;
  start: string;
  facts: string[];
  nodes: StoryNode[];
}
export interface GraphState {
  node: string;
  facts: string[];
}
export function conditionMet(facts: readonly string[], condition?: StoryCondition): boolean {
  if (!condition) return true;
  const have = new Set(facts);
  return (condition.all ?? []).every(f=>have.has(f)) &&
    (condition.any === undefined || condition.any.some(f=>have.has(f))) &&
    (condition.none ?? []).every(f=>!have.has(f));
}
export function initialGraphState(graph: StoryGraph): GraphState {
  return {node:graph.start,facts:[]};
}
export function availableGraphChoices(graph: StoryGraph, state: GraphState): StoryChoice[] {
  return (graph.nodes.find(n=>n.id===state.node)?.choices ?? []).filter(c=>conditionMet(state.facts,c.requires));
}
export function advanceGraph(graph: StoryGraph,state: GraphState,choiceId: string): GraphState {
  const choice=availableGraphChoices(graph,state).find(c=>c.id===choiceId);
  if (!choice) throw new Error('Unavailable story choice: '+choiceId);
  const facts=new Set(state.facts);
  for (const f of choice.clear ?? []) facts.delete(f);
  for (const f of choice.set ?? []) facts.add(f);
  return {node:choice.next,facts:[...facts].sort()};
}
export interface GraphAudit {
  errors:string[];
  reachableNodes:string[];
  reachableEndings:string[];
  states:number;
  complete:boolean;
}
/** Explore the exact finite state space, not just structural connectivity.
 * Repeated node/fact combinations collapse; a reverse traversal finds
 * states that cannot reach any ending, even through cycles.
 * Cap the search explicitly rather than claiming success on partial coverage. */
export function auditStoryGraph(graph: StoryGraph, maxStates=50000): GraphAudit {
  const errors:string[]=[];
  const result:GraphAudit={errors,reachableNodes:[],reachableEndings:[],states:0,complete:false};
  const nodes=new Map<string,StoryNode>(), facts=new Set(graph.facts);
  const endings=new Set<string>();
  if (graph.version!==1) errors.push('Unsupported graph version');
  if (!graph.id.trim()) errors.push('Missing graph ID');
  if (facts.size!==graph.facts.length || graph.facts.some(f=>!f.trim())) errors.push('Duplicate or empty fact ID');
  for(const n of graph.nodes){
    if(!n.id.trim()||nodes.has(n.id)) errors.push('Duplicate or empty node: '+n.id);
    nodes.set(n.id,n);
    if(!n.title.trim()||!n.text.trim()||!n.episode.trim())errors.push('Missing story text or metadata: '+n.id);
    if(!Number.isInteger(n.act)||n.act<1||n.act>8)errors.push('Invalid act: '+n.id);
    if(n.ending!==undefined){
      if(!n.ending.trim()||endings.has(n.ending))errors.push('Duplicate or empty ending: '+n.id);
      endings.add(n.ending);
      if(n.choices.length)errors.push('Ending has choices: '+n.id);
    }else if(!n.choices.length)errors.push('Non-ending has no choices: '+n.id);
    const ids=new Set<string>();
    for(const c of n.choices){
      const at=n.id+'/'+c.id;
      if(!c.id.trim()||ids.has(c.id))errors.push('Duplicate or empty choice: '+at);
      ids.add(c.id);
      if(!c.label.trim()||!c.preview.trim()||!c.result.trim())errors.push('Missing choice text: '+at);
      if(c.requires?.any?.length===0)errors.push('Empty any condition: '+at);
      for(const f of [...(c.requires?.all??[]),...(c.requires?.any??[]),...(c.requires?.none??[]),...(c.set??[]),...(c.clear??[])])
        if(!facts.has(f))errors.push('Unknown fact '+f+' at '+at);
      if(c.set?.some(f=>c.clear?.includes(f)))errors.push('Contradictory effect: '+at);
    }
  }
  if(!nodes.has(graph.start))errors.push('Missing start node');
  if(!endings.size)errors.push('No ending nodes');
  for(const n of graph.nodes)for(const c of n.choices)if(!nodes.has(c.next))errors.push('Broken link: '+n.id+'/'+c.id+' -> '+c.next);
  if(errors.length)return result;
  const key=(s:GraphState)=>JSON.stringify([s.node,s.facts]);
  const start=initialGraphState(graph), queue=[start], seen=new Set([key(start)]);
  const reverse=new Map<string,Set<string>>(), terminal=new Set<string>(), reached=new Set<string>(), reachedEndings=new Set<string>();
  const reachedChoices=new Set<string>();
  for(let i=0;i<queue.length;i++){
    const s=queue[i], k=key(s), n=nodes.get(s.node)!;
    reached.add(n.id);
    if(n.ending!==undefined){terminal.add(k);reachedEndings.add(n.ending);continue;}
    for(const c of availableGraphChoices(graph,s)){
      reachedChoices.add(JSON.stringify([n.id,c.id]));
      const next=advanceGraph(graph,s,c.id), nk=key(next);
      if(!reverse.has(nk))reverse.set(nk,new Set());
      reverse.get(nk)!.add(k);
      if(!seen.has(nk)){
        if(seen.size>=maxStates){
          errors.push('State exploration limit reached; audit incomplete');
          return {...result,states:seen.size,reachableNodes:[...reached].sort(),reachableEndings:[...reachedEndings].sort()};
        }
        seen.add(nk);queue.push(next);
      }
    }
  }
  const solvable=new Set(terminal), work=[...terminal];
  for(let i=0;i<work.length;i++)for(const prev of reverse.get(work[i])??[])if(!solvable.has(prev)){solvable.add(prev);work.push(prev);}
  for(const n of graph.nodes){
    if(!reached.has(n.id))errors.push('Unreachable node: '+n.id);
    else for(const c of n.choices)if(!reachedChoices.has(JSON.stringify([n.id,c.id])))errors.push('Unreachable choice: '+n.id+'/'+c.id);
  }
  for(const s of queue)if(!solvable.has(key(s)))errors.push('No ending reachable from '+s.node+' with facts '+s.facts.join(', '));
  return {errors,reachableNodes:[...reached].sort(),reachableEndings:[...reachedEndings].sort(),states:seen.size,complete:true};
}
