import { describe, expect, it } from 'vitest';
import raw from '../../content/dead-signal/story-graph.prototype.json' with { type: 'json' };
import { auditStoryGraph, advanceGraph, availableGraphChoices, initialGraphState, type StoryGraph } from '../../src/engine/storyGraph';
const graph = raw as StoryGraph;
const copy = ():StoryGraph => structuredClone(graph);
describe('SG01/02 story graph',()=>{
  it('exhaustively validates the sample and reaches every ending',()=>{
    const report=auditStoryGraph(graph);
    expect(report.errors).toEqual([]);
    expect(report.complete).toBe(true);
    expect(report.reachableNodes).toHaveLength(graph.nodes.length);
    expect(report.reachableEndings).toEqual(['destroy','isolate','restore','restore_supervised']);
  });
  it('retains past choices without mutating earlier states',()=>{
    const initial=initialGraphState(graph);
    const fire=advanceGraph(graph,initial,'research');
    const sun=advanceGraph(graph,fire,'help');
    expect(fire.facts).toEqual([]);
    expect(availableGraphChoices(graph,sun).map(c=>c.id)).toEqual(['repair','leave']);
    expect(()=>advanceGraph(graph,sun,'evacuate')).toThrow();
    const vault=advanceGraph(graph,sun,'repair');
    const source=advanceGraph(graph,vault,'read');
    expect(source.facts).toEqual(['scientist_ally','sun_saved','vault_evidence']);
    expect(advanceGraph(graph,source,'supervise').node).toBe('supervised');
  });
  it('supports alternate paths and conditional endings',()=>{
    let s=initialGraphState(graph);
    for(const id of ['patrol','report','evacuate','seal'])s=advanceGraph(graph,s,id);
    expect(s.facts).toEqual(['authority_ally','evacuation']);
    expect(availableGraphChoices(graph,s).map(c=>c.id)).toEqual(['restore','isolate','destroy']);
  });
  it('rejects missing destinations and undeclared facts',()=>{
    const g=copy();g.nodes[0].choices[0].next='missing';g.nodes[0].choices[0].set=['unknown'];
    expect(auditStoryGraph(g).errors.join(' ')).toMatch(/Broken link/);
    expect(auditStoryGraph(g).errors.join(' ')).toMatch(/Unknown fact/);
  });
  it('detects conditional dead ends and unreachable choices',()=>{
    const g=copy();g.nodes.find(n=>n.id==='sun')!.choices.forEach(c=>c.requires={all:['vault_evidence']});
    const r=auditStoryGraph(g);
    expect(r.errors.some(e=>e.includes('No ending reachable from sun'))).toBe(true);
    expect(r.errors.some(e=>e.includes('Unreachable choice: sun/'))).toBe(true);
  });
  it('permits cycles with exits but rejects closed cycles',()=>{
    const g=copy();const node=g.nodes.find(n=>n.id==='vault')!;
    node.choices.push({...node.choices[1],id:'repeat',next:'vault'});
    expect(auditStoryGraph(g).errors).toEqual([]);
    node.choices=[node.choices.at(-1)!];
    expect(auditStoryGraph(g).errors.some(e=>e.includes('No ending reachable from vault'))).toBe(true);
  });
  it('reports state-budget exhaustion rather than claiming success',()=>{
    const r=auditStoryGraph(graph,2);
    expect(r.complete).toBe(false);
    expect(r.errors.join(' ')).toMatch(/limit/);
  });
});
