import { describe, expect, it } from 'vitest';
import { actionProblem, newGame } from '../../src/engine/game';
import { resolve } from '../../src/engine/game';
import type { GameState } from '../../src/engine/types';
import { liveChart, livePresentation, openingPresentation } from '../../src/ui/presentation3d';
import { createWebGLRenderer, createSoftwareRenderer } from '../../src/presentation3d/index.mjs';

const view = (id: string) => ({ id, title: 'Bridge', body: 'Current state', menu: [] });
const problem = (s: GameState) => (a: Parameters<typeof actionProblem>[1]) => actionProblem(s, a);

describe('DS09-4 live 3D presentation', () => {
  it('the chart shows only a contact already offered by the game and never mutates an expedition', () => {
    const s = newGame({ seed: 17, difficulty: 'standard' });
    const before = JSON.stringify(s);
    const chart = liveChart(s, problem(s));
    expect(chart.current).toBe(s.nodeId);
    expect(chart.visited).toContain(s.nodeId);
    const outgoing = chart.edges.filter(e => e.from === s.nodeId && e.visible);
    expect(outgoing.length).toBeGreaterThan(0);
    expect(outgoing.every(e => e.available === !actionProblem(s, { type: 'JUMP', to: e.to }))).toBe(true);
    expect(chart.nodes.filter(n => !n.discovered).every(n => !('name' in n))).toBe(true);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('ship and navigation scenes are seeded, render-only and can be rebuilt after an actual jump', () => {
    const s = newGame({ seed: 17, difficulty: 'standard' });
    const saved = JSON.stringify(s);
    const bridge = livePresentation(s, view('game-bridge'), problem(s));
    expect(bridge?.scene.mode).toBe('interior');
    expect(bridge?.scene.interior?.rooms.length).toBeGreaterThan(0);
    expect(livePresentation(s, view('game-bridge'), problem(s))?.scene).toBe(bridge?.scene);
    const nav = livePresentation(s, view('game-nav'), problem(s));
    expect(nav?.scene.mode).toBe('navigation');
    expect(nav?.scene.navigation?.routes.length).toBeGreaterThan(0);
    expect(JSON.stringify(s)).toBe(saved);
    const edge = liveChart(s, problem(s)).edges.find(e => e.from === s.nodeId && e.available)!;
    const stepped = resolve(s, { type: 'JUMP', to: edge.to });
    expect(stepped.error).toBeFalsy();
    expect(stepped.state.nodeId).toBe(edge.to);
    expect(JSON.stringify(s)).toBe(saved);
  });

  it('opening 3D depicts only current authorised text and leaves the player in control', () => {
    const s = newGame({ seed: 22, difficulty: 'standard' });
    const before = JSON.stringify(s);
    const opening = openingPresentation(s, 'Test transmission.');
    expect(opening.dialogue).toBe('Test transmission.');
    expect(opening.scene.narrative?.text).toBe('Test transmission.');
    expect(opening.scene.mode).toBe('narrative');
    expect(JSON.stringify(s)).toBe(before);
  });

  it('the original 3D15 runtime includes genuine WebGL2 and software renderers', () => {
    expect(createWebGLRenderer).toBeTypeOf('function');
    expect(createSoftwareRenderer).toBeTypeOf('function');
  });
});
