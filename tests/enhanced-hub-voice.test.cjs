const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('public/vendor/narbe-choice-voice.js','utf8').split('/* upstream: voice-manager.js */')[1];
function fixture({accept=true,embedded=true}={}){
 const calls=[];let callback;
 const window={NarbePlatform:{speech:{getVoices:()=>[{name:'English',lang:'en-GB'}],onVoicesChanged(){},cancel(){},speak(t){calls.push(['native',t]);return {started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}}}},settings:{open:()=>({readCached:()=>({ttsEnabled:true,rate:1,pitch:1,volume:1}),save:p=>p})}}};
 window.parent=embedded?{SwitchHubSpeech:{version:1,speak(c,t,done){calls.push(['bridge',t]);assert.equal(c,window);callback=done;return accept},cancel(){calls.push(['cancel']);callback?.('cancelled')}}}:window;
 vm.runInNewContext(source,{window,console,setTimeout,clearTimeout});
 return {voice:window.NarbeVoiceManager,calls,finish:r=>callback(r)};
}
test('embedded speech waits for shared hub completion',async()=>{const h=fixture();const ticket=h.voice.speak('Open journal');let done=false;ticket.finished.then(()=>done=true);await Promise.resolve();assert.equal(done,false);h.finish('ended');assert.equal((await ticket.finished).reason,'end');assert.deepEqual(h.calls,[['bridge','Open journal']])});
test('declined bridge and standalone use native speech',async()=>{for(const h of [fixture({accept:false}),fixture({embedded:false})]){assert.equal((await h.voice.speak('Inspect ship').finished).reason,'end');assert.equal(h.calls.at(-1)[0],'native')}});
test('forced communication bypasses bridge',async()=>{const h=fixture();await h.voice.speak('I need help',{force:true}).finished;assert.deepEqual(h.calls,[['native','I need help']])});
test('cancellation releases ticket',async()=>{const h=fixture();const ticket=h.voice.speak('Old');ticket.cancel();assert.equal((await ticket.finished).reason,'cancelled');assert.deepEqual(h.calls,[['bridge','Old'],['cancel']])});

test('complete narrative utterance can borrow the hub engine',async()=>{const h=fixture();const ticket=h.voice.speak('Open journal',{completeUtterance:true});h.finish('ended');assert.equal((await ticket.finished).reason,'end');assert.deepEqual(h.calls,[['bridge','Open journal']])});
