/** CPU-only presentation sample benchmark for CI. This is NOT a GPU/FPS claim.
 * Measures the same authored source/frames used by the live combat host.
 */
import { performance } from 'node:perf_hooks';
import {
  createCombatScene, combatPreset, sampleCombat, sampleCombatCamera,
} from '../src/presentation3d/index.mjs';

const scenarios=['victory','defence','retreat','enemy-flee','defeat','repair'];
const seeds=[7,29,142];
const frameTimes=[];
let scenes=0,maxObjects=0,maxVertices=0,frames=0;
for (const name of scenarios) {
  for (const seed of seeds) {
    const scene=createCombatScene({ seed, enemy:{id:'raider',name:'Performance Target',archetype:'raider'},replay:combatPreset(name) });
    const original=JSON.stringify(scene.combat.compiled);
    maxObjects=Math.max(maxObjects,scene.objects.length);
    const vertices=scene.objects.reduce((n,o)=>n+o.geometry.positions.length/3,0);
    maxVertices=Math.max(maxVertices,vertices);
    for(let i=0;i<90;i++){
      const elapsed=i/89*scene.combat.compiled.duration;
      const t=performance.now();
      const frame=sampleCombat(scene,elapsed);
      const pose=sampleCombatCamera(scene,frame);
      frameTimes.push(performance.now()-t);
      if(frame.transforms.length!==scene.objects.length||
        !pose.eye.every(Number.isFinite)||!pose.target.every(Number.isFinite))
        throw Error('Non-finite or incomplete frame '+name+':'+seed+':'+i);
      frames++;
    }
    if(JSON.stringify(scene.combat.compiled)!==original)
      throw Error('Visual sample changed the combat timeline');
    scenes++;
  }
}
if(maxObjects>160)throw Error('Unbounded draw object count: '+maxObjects);
frameTimes.sort((a,b)=>a-b);
const p=q=>Number(frameTimes[Math.min(frameTimes.length-1,Math.floor(q*(frameTimes.length-1)))].toFixed(3));
const report={kind:'CPU-only, not a GPU FPS benchmark',scenes,frames,seeds,scenarios,maxObjects,maxVertices,medianMs:p(.5),p95Ms:p(.95),p99Ms:p(.99)};
console.log('DS09-7 combat presentation sampling:',JSON.stringify(report));
