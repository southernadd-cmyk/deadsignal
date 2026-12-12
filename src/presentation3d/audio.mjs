// Optional procedural presentation audio; never advances game state.
export function createAudioDirector(factory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)()) {
 let ctx,master,bed=[],effects=new Set(),enabled=false,mode='ship',generation=0;
 const frequencies={ship:55,interior:48,station:65,combat:42,navigation:72,narrative:52,camera:58,jump:90,nebula:38};
 function clear(){for(const n of [...bed,...effects]){try{n.stop()}catch{} try{n.disconnect()}catch{}}bed=[];effects.clear()}
 function tone(f,volume,type='sine',duration=0,end=f){const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(duration?0:volume,t);if(duration){g.gain.linearRampToValueAtTime(volume,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.frequency.exponentialRampToValueAtTime(end,t+duration)}o.connect(g);g.connect(master);o.onended=()=>{effects.delete(o);o.disconnect();g.disconnect()};o.start();if(duration){effects.add(o);o.stop(t+duration)}else bed.push(o);return o}
 function refresh(){clear();if(enabled&&ctx?.state==='running'){const f=frequencies[mode]??45;tone(f,.035);tone(f*1.503,.012,'triangle')}}
 async function toggle(){const token=++generation;if(enabled){enabled=false;clear();return false}try{if(!ctx){ctx=factory();master=ctx.createGain();master.gain.value=.35;master.connect(ctx.destination)}await ctx.resume();if(token!==generation)return enabled;enabled=ctx.state==='running';refresh();return enabled}catch{enabled=false;clear();return false}}
 function scene(next){mode=next;refresh()}
 function cue(kind){if(!enabled||ctx?.state!=='running'||effects.size>=8)return;const p={select:[440,330,.09],shot:[220,65,.22],destroy:[95,30,.55],jump:[90,420,.65],dock:[330,165,.3],arrival:[220,440,.3]}[kind];if(p)tone(p[0],.12,'triangle',p[2],p[1])}
 function suspend(){++generation;clear();if(ctx)Promise.resolve(ctx.suspend()).catch(()=>{})}
 async function resume(){if(!enabled)return;const token=++generation;try{await ctx.resume();if(token===generation&&enabled)refresh()}catch{}}
 function dispose(){enabled=false;++generation;clear();if(ctx)Promise.resolve(ctx.close()).catch(()=>{})}
 return {toggle,scene,cue,suspend,resume,dispose,get enabled(){return enabled}};
}
