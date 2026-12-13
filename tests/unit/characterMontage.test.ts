import {describe,it,expect} from 'vitest';
import {montageLayout,shotLayout,shotPortraitCount} from '../../src/presentation3d/character-montage';
describe('CA10 cast montage',()=>{
 it('does not invent portraits for empty rosters',()=>expect(montageLayout(0,1280,720)).toEqual([]));
 it('keeps a single character centred',()=>{const [r]=montageLayout(1,1280,720);expect(r.x+r.width/2).toBeCloseTo(640);});
 it('uses a larger lead with two flanks and caps count',()=>{const r=montageLayout(4,1280,720);expect(r).toHaveLength(3);expect(r[0].height).toBeGreaterThan(r[1].height);expect(r[1].x).toBeLessThan(r[0].x);expect(r[2].x).toBeGreaterThan(r[0].x);});
 it('preserves upper environment and anchors portraits to bottom',()=>{for(const r of montageLayout(3,1280,720)){expect(r.y).toBeGreaterThanOrEqual(720*.34);expect(r.y+r.height).toBeCloseTo(720);}});
});

describe('CA13 shot composition',()=>{
 it('does not obscure establishing or object shots',()=>{for(const shot of ['wide','detail'] as const)expect(shotLayout(shot,3,1280,720)).toEqual([]);});
 it('uses one off-centre close-up, never an invented actor',()=>{expect(shotPortraitCount('portrait',0)).toBe(0);const r=shotLayout('portrait',3,1280,720);expect(r).toHaveLength(1);expect(r[0].height).toBeGreaterThan(600);expect(r[0].x+r[0].width/2).toBeLessThan(640);});
 it('keeps the central environment clear in ensemble compositions',()=>{const r=shotLayout('tableau',3,1280,720);expect(r).toHaveLength(3);for(const p of r){expect(p.x>=0&&p.x+p.width<=1280).toBe(true);expect(p.y).toBeGreaterThan(360);expect(p.x+p.width<640||p.x>640).toBe(true);}});
});
