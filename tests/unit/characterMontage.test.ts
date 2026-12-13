import {describe,it,expect} from 'vitest';
import {montageLayout} from '../../src/presentation3d/character-montage';
describe('CA10 cast montage',()=>{
 it('does not invent portraits for empty rosters',()=>expect(montageLayout(0,1280,720)).toEqual([]));
 it('keeps a single character centred',()=>{const [r]=montageLayout(1,1280,720);expect(r.x+r.width/2).toBeCloseTo(640);});
 it('uses a larger lead with two flanks and caps count',()=>{const r=montageLayout(4,1280,720);expect(r).toHaveLength(3);expect(r[0].height).toBeGreaterThan(r[1].height);expect(r[1].x).toBeLessThan(r[0].x);expect(r[2].x).toBeGreaterThan(r[0].x);});
 it('preserves upper environment and anchors portraits to bottom',()=>{for(const r of montageLayout(3,1280,720)){expect(r.y).toBeGreaterThanOrEqual(720*.34);expect(r.y+r.height).toBeCloseTo(720);}});
});
