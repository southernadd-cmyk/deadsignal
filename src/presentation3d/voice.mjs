// Explicit playback only; speech completion never changes narrative state.
export function createVoiceDirector(engine=globalThis.speechSynthesis, make=text=>new SpeechSynthesisUtterance(text), status=()=>{}) {
 let current=null, generation=0;
 function stop(){++generation; if(current){current=null;try{engine.cancel()}catch{}} status('idle')}
 function play(text,speaker='narrator'){
  stop(); if(!engine||!text){status('unavailable');return false}
  const token=generation;
  try{const u=make(text);u.lang='en-GB';u.rate=.94;u.pitch=({mara:1.05,ivo:.88,nia:1.12,narrator:.95})[speaker]??1;
   const voices=engine.getVoices?.()??[];const local=voices.find(v=>v.localService&&v.lang==='en-GB');if(local)u.voice=local;
   current=u;u.onend=()=>{if(token===generation){current=null;status('idle')}};u.onerror=()=>{if(token===generation){current=null;status('unavailable')}};status('playing');engine.speak(u);return true;
  }catch{current=null;status('unavailable');return false}
 }
 return {play,stop,get playing(){return !!current}};
}
