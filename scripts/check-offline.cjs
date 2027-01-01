/* Exercise the exact Vite release with the real Dead Signal UI and a minimal
 * same-origin Hub protocol fixture. Actual Hub catalogue/download UI is
 * acceptance-tested separately; this test is the portable CI regression. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const site=path.resolve(process.argv[2]||'dist'),m=JSON.parse(fs.readFileSync(path.join(site,'offline-manifest.json')));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.equal(m.version,sha(JSON.stringify(m.files)));assert.equal(m.totalBytes,m.files.reduce((n,f)=>n+f.bytes,0));
for(const f of m.files){const b=fs.readFileSync(path.join(site,f.path));assert.equal(f.bytes,b.length);assert.equal(f.sha256,sha(b));assert(!/\.map$/.test(f.path));}
assert(m.files.some(f=>f.path.startsWith('build/')&&f.path.endsWith('.js')));
assert(m.files.some(f=>f.path==='assets/audio/music/silent_lanes.ogg'));
assert(m.files.some(f=>f.path==='assets/audio/music/silent_lanes.mp3'));
assert(!m.files.some(f=>f.path==='assets/branding/key_art.png'));
const fixture=`<!doctype html><html><body><script src="/switch/voice.js"></script>
<script>
const prefs=JSON.parse(localStorage.getItem('test-prefs')||'{"auto":false}');
NarbeScanManager.updateSettings({autoScan:prefs.auto,scanSpeedIndex:0,inputSensitivityIndex:0,parking:'off',waitForSpeech:true});
NarbeVoiceManager.updateSettings({ttsEnabled:true,voiceName:'Remote test'});
window.launch=(version,profile,offline=true)=>{const f=document.createElement('iframe');f.id='game';f.title='Dead Signal';f.style='width:100vw;height:95vh;border:0';f.src='/deadsignal/index.html?hubProfile='+profile+(offline?'&hubOffline=1&hubOfflineVersion='+version:'');document.body.append(f)};
addEventListener('message',e=>{const f=document.querySelector('#game');if(e.origin===location.origin&&e.source===f?.contentWindow&&e.data?.action==='focusBackButton')f.remove()});
</script></body></html>`;
const shellWorker=`self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open('test-deadsignal-shell');await c.addAll(['/switch/','/switch/voice.js']);await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(new URL(e.request.url).pathname.startsWith('/switch/'))e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))})`;
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.md':'text/plain','.txt':'text/plain'};
let gameHits=0;const hits=[];
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 const reply=(status,type,body)=>{res.writeHead(status,{'Content-Type':type});res.end(body)};
 if(p==='/switch/')return reply(200,'text/html',fixture);
 if(p==='/switch/worker.js')return reply(200,'text/javascript',shellWorker);
 if(p==='/switch/voice.js')return reply(200,'text/javascript',fs.readFileSync(path.join(site,'vendor/narbe-choice-voice.js')));
 if(!p.startsWith('/deadsignal/'))return reply(404,'text/plain','Not found');
 if(p!=='/deadsignal/offline-worker.js'){gameHits++;hits.push(p)}
 const file=path.resolve(site,decodeURIComponent(p.slice('/deadsignal/'.length)||'index.html'));
 if(!file.startsWith(site+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return reply(404,'text/plain','Not found');
 return reply(200,types[path.extname(file)]||'application/octet-stream',fs.readFileSync(file));
});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],...(process.env.CHECK_BROWSER?{executablePath:process.env.CHECK_BROWSER}:{})});
 for(const auto of [false,true]){
 const profile='a'.repeat(32),key='switch-hub-save-v1:'+profile+':deadsignal:expedition:current',ctx=await browser.newContext({viewport:auto?{width:390,height:844}:{width:1366,height:768},reducedMotion:'reduce'});
 await ctx.addInitScript(auto=>{
  if(location.pathname==='/switch/')localStorage.setItem('test-prefs',JSON.stringify({auto}));
  const local={name:'Local test',lang:'en-GB',localService:true},remote={name:'Remote test',lang:'en-GB',localService:false};window.testVoices=[];
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}});
  Object.defineProperty(speechSynthesis,'getVoices',{value:()=>location.pathname.startsWith('/deadsignal')&&auto?[remote]:[remote,local]});
  Object.defineProperty(speechSynthesis,'speak',{value:u=>{window.testVoices.push({text:u.text,local:u.voice?.localService});setTimeout(()=>{u.onstart?.();u.onend?.()},5)}});
  Object.defineProperty(speechSynthesis,'cancel',{value:()=>{}});
 },auto);
 let page=await ctx.newPage();await page.goto(origin+'/switch/');
 const installed=await page.evaluate(async()=>{
  const m=await(await fetch('/deadsignal/offline-manifest.json')).json();
  const reg=await navigator.serviceWorker.register('/deadsignal/offline-worker.js',{scope:'/deadsignal/'});
  await new Promise((resolve,reject)=>{const check=()=>reg.active?.state==='activated'?resolve():setTimeout(check,50);check();setTimeout(()=>reject(Error('Worker activation timeout')),10000)});
  await navigator.serviceWorker.register('/switch/worker.js',{scope:'/switch/'});
  const cacheName='switch-hub-offline-v1:'+m.gameId+':'+m.version,cache=await caches.open(cacheName);
  for(const f of m.files){const url=new URL('/deadsignal/'+f.path,location.origin),r=await fetch(url),b=await r.clone().arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(!r.ok||hash!==f.sha256||b.byteLength!==f.bytes)throw Error('Invalid '+f.path);await cache.put(url,r)}
  await(await caches.open('switch-hub-offline-meta-v1')).put('/deadsignal/offline-installed.json',new Response(JSON.stringify({...m,cacheName,game:{id:m.gameId}})));
  await navigator.serviceWorker.ready;return cacheName;
 });
 const count=gameHits;await ctx.setOffline(true);await page.close();page=await ctx.newPage();await page.goto(origin+'/switch/');
 const launch=async(version=m.version)=>{await page.evaluate(({version,profile})=>window.launch(version,profile),{version,profile});return page.frameLocator('#game')};
 let f=await launch();await f.locator('#app[data-screen=title]').waitFor({timeout:45000});
 let gf=page.frames().find(x=>x.url().includes('/deadsignal/'));assert.equal(await gf.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),origin+'/deadsignal/offline-worker.js');assert.equal(await gf.evaluate(()=>navigator.onLine),false);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
 assert.match(await f.locator('.offline-speech-note').innerText(),auto?/unavailable/:/device voice/);
 await f.locator('#main').focus();
 const select=async id=>{const btn=f.locator('[data-id="'+id+'"][data-scan]:not([aria-disabled=true])');await btn.waitFor({timeout:20000});if(auto)await f.locator('[data-id="'+id+'"].is-scan-focus').waitFor({timeout:30000});else for(let i=0;!(await btn.evaluate(e=>e.classList.contains('is-scan-focus')));i++){assert(i<45,'Unreachable '+id);await page.keyboard.press('Space',{delay:20});await page.waitForTimeout(100)}await page.keyboard.press('Enter',{delay:20});await page.waitForTimeout(150)};
 for(const id of ['title-new','launch-mode','launch-m-slice','launch-start','opening-skip','br-nav','nav-kestrel','confirm-ok','ch-sweep','ch-pull','enc-continue','br-pause'])await select(id);
 const help=await gf.evaluate(async()=>{window.testVoices=[];const a=window.__deadsignal;await a.callForHelp();return {calls:window.testVoices,held:a.scanner.isHeld('speech'),text:document.querySelector('#hint').textContent}});
 assert(!help.held);assert.match(help.text,/I need help/);assert(auto?help.calls.length===0:help.calls.some(v=>v.local&&v.text.includes('I need help')));assert(help.calls.every(v=>v.local===true));
 for(const id of ['pa-quit','title-exit-hub','confirm-ok'])await select(id);
 await page.locator('#game').waitFor({state:'detached'});const saved=await page.evaluate(key=>localStorage.getItem(key),key);assert(saved&&saved.includes('kestrel'));
 await page.close();page=await ctx.newPage();await page.goto(origin+'/switch/');f=await launch();await f.locator('#app[data-screen=title]').waitFor();await f.locator('#main').focus();await select('title-continue');await f.locator('#app[data-screen=game-bridge]').waitFor();assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),saved);
 gf=page.frames().find(x=>x.url().includes('/deadsignal/'));assert.equal(await gf.evaluate(async()=> (await fetch('assets/events/derelict.png?cache-bust=1')).status),200);assert.equal(await gf.evaluate(async()=> (await fetch('assets/branding/key_art.png')).status),503);
 await page.evaluate(async cacheName=>await(await caches.open(cacheName)).delete('/deadsignal/assets/events/derelict.png'),installed);
 assert.equal(await gf.evaluate(async()=> (await fetch('assets/events/derelict.png')).status),503);
 for(const id of ['br-pause','pa-quit','title-exit-hub','confirm-ok'])await select(id);await page.locator('#game').waitFor({state:'detached'});
 f=await launch('f'.repeat(64));await f.getByText(/downloaded game is incomplete/).waitFor();
 assert.equal(gameHits,count,'Unexpected offline runtime HTTP: '+hits.slice(count).join(', '));await ctx.setOffline(false);const online=await ctx.newPage();await online.goto(origin+'/deadsignal/');await online.locator('#app').waitFor();assert(gameHits>count);
 console.log('Dead Signal offline '+(auto?'one':'two')+' switch: exact package, cold first play, Kestrel encounter, local/no voice Help, exact save/resume, missing and stale rejected, no network, online unaffected');
 await ctx.close();
 }
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
