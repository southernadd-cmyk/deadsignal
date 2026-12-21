import { expect, test } from 'vitest';
import { AAPA_EPISODES } from '../src/engine/episodeGraph';
import { replayRoutes } from './routeAudit';

test('STORY10a committed choices on complete routes from launch',()=>{
  const scenes=new Set<string>();
  const seen=replayRoutes(s=>scenes.add(s.director!.cursor.node));
  const missing=AAPA_EPISODES.scenes.flatMap(s=>s.choices.map(c=>c.id)).filter(id=>!seen.has(id));
  expect(missing.sort()).toEqual([
    'other.memorial.1','other.memorial.2','other.memorial.3','other.review.3',
    'shores.contact.1','sirens.signal.1'
  ]);
  expect(seen.size).toBe(118);
  expect(scenes.has('broken.revoke')).toBe(true);
},30000);
