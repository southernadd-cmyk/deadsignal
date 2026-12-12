// Cosmetic-only timeline: never touches GameState, RNG, rewards or switch scanning.
// Clamp long frame gaps (background tabs or GPU stalls) instead of skipping whole beats.
export const MAX_REPLAY_FRAME_DELTA_MS = 100;
export function combatFrameIntervalMs(backend='WebGL2') {
 return backend==='Canvas3D software fallback'?1000/20:1000/30;
}
export function createCombatPlaybackClock() {
 let previous=null,visibleBefore=false,elapsed=0;
 return {
  sample(now,visible=true) {
   if(!Number.isFinite(now))return elapsed;
   if(previous!==null&&visible&&visibleBefore)
    elapsed+=Math.max(0,Math.min(MAX_REPLAY_FRAME_DELTA_MS,now-previous));
   previous=now;visibleBefore=Boolean(visible);
   return elapsed;
  },
  reset(){previous=null;visibleBefore=false;elapsed=0},
 };
}
