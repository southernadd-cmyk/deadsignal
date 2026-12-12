import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/engine/game';
import { statusBar } from '../../src/ui/views';

describe('DS09-9 accessible ship status strip', () => {
  it('renders eight labelled live values with no icons and three visual gauge bars', () => {
    const s = newGame({ seed: 42, difficulty: 'standard' });
    const html = statusBar(s);
    expect(html).not.toMatch(/<img|class="ico"/);
    expect(html).toContain('class="vitals"');
    expect(html).toContain('class="counters"');
    expect((html.match(/class="st gauge /g) ?? [])).toHaveLength(3);
    expect((html.match(/class="st counter/g) ?? [])).toHaveLength(5);
    for (const label of ['Hull','Shield','Oxygen','Fuel','Supplies','Scrap','Parts','Crew']) {
      expect(html).toContain('<span class="st-l">'+label+'</span>');
    }
    expect((html.match(/class="segs"/g) ?? [])).toHaveLength(3);
    expect(html).toContain('<strong>'+s.ship.hull+'/'+s.ship.hullMax+'</strong>');
    expect(html).toContain('<strong>'+s.inventory.fuel+'</strong>');
  });

  it('retains text-only critical warnings when resources or hull run low', () => {
    const s = newGame({ seed: 42, difficulty: 'standard' });
    s.ship.hull = 1;
    s.inventory.fuel = 0;
    const html = statusBar(s);
    expect(html).not.toContain('<img');
    expect(html).toContain('g-hull st-low');
    expect(html).toContain('class="st counter st-low"');
    expect(html).toContain('<strong>1/'+s.ship.hullMax+'</strong>');
    expect(html).toContain('<strong>0</strong>');
  });
});
