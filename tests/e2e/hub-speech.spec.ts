import {expect,test} from '@playwright/test';

test('Hub announcements speak without focus and wait for completion, including interruptions',async({page})=>{
  await page.route('**/hub-fixture.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
  NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,waitForSpeech:true,parking:'off'});
  NarbeVoiceManager.updateSettings({ttsEnabled:true});
  </script><iframe title="Dead Signal" src="/" style="width:100%;height:90vh"></iframe></body></html>`}));
  await page.goto('/hub-fixture.html');
  await expect(page.frameLocator('iframe').locator('#app')).toHaveAttribute('data-screen','title');
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
  await child.evaluate(()=>window.focus());
  await child.evaluate(()=>{
    window.focus();
    const w=window as any;
    const a=w.__deadsignal;
    const pending:any[]=[];
    w.__speechTickets=pending;
    w.NarbeVoiceManager.speak=(text:string)=>{
      let finish:(v:any)=>void=()=>{};
      const finished=new Promise(resolve=>{finish=resolve;});
      const t={text,finished,finish,cancel:()=>finish({started:true,reason:'cancelled'})};
      pending.push(t);return t;
    };
    a.scanner.refresh({reset:true});
    a.announce('Test story narration without a highlighted choice');
  });
  const read=()=>child.evaluate(()=>{const w=window as any;return {id:w.__deadsignal.scanner.currentId,texts:w.__speechTickets.map((x:any)=>x.text)};});
  await expect.poll(read).toMatchObject({id:null,texts:expect.arrayContaining([expect.stringContaining('Test story narration')])});
  await page.waitForTimeout(1400);
  expect((await read()).id).toBeNull();
  await child.evaluate(()=>{const t=(window as any).__speechTickets.at(-1);t.finish({started:true,reason:'end'});});
  await expect.poll(async()=>!!(await read()).id).toBe(true);
  const id=(await read()).id;
  await page.waitForTimeout(1400);
  expect((await read()).id).toBe(id);
  await child.evaluate(()=>{const t=(window as any).__speechTickets.at(-1);t.cancel();});
  await expect.poll(async()=>(await read()).id).not.toBe(id);
});

test('Hub speech failure retries device voice once; both failing sets exact status',async({page})=>{
  await page.route('**/hub-fixture.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
  NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,waitForSpeech:true,parking:'off'});
  NarbeVoiceManager.updateSettings({ttsEnabled:true});
  localStorage.setItem('deadsignal.settings.v1',JSON.stringify({version:1,graphicsEnabled:false}));
  </script><iframe title="Dead Signal" src="/" style="width:100%;height:90vh"></iframe></body></html>`}));
  await page.goto('/hub-fixture.html');
  await expect(page.frameLocator('iframe').locator('#app')).toHaveAttribute('data-screen','title');
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
  const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
  await child.evaluate(()=>{
    const w=window as any;
    w.__hubCalls=[];w.__nativeCalls=[];w.__nativeMode='end';
    w.NarbeVoiceManager.speak=(text:string)=>{w.__hubCalls.push(text);return {finished:Promise.resolve({reason:'unavailable',started:false}),cancel(){}};};
    w.speechSynthesis.speak=(u:SpeechSynthesisUtterance)=>{w.__nativeCalls.push(u.text);queueMicrotask(()=>w.__nativeMode==='end'?u.onend?.(new Event('end') as any):u.onerror?.(new Event('error') as any));};
    w.speechSynthesis.cancel=()=>{};
  });
  await child.evaluate(()=> (window as any).__deadsignal.announce('Fallback story line'));
  await expect.poll(()=>child.evaluate(()=> (window as any).__nativeCalls)).toEqual(expect.arrayContaining([expect.stringContaining('Fallback story line')]));
  expect(await child.evaluate(()=> (window as any).__deadsignal.speech.statusText())).toBe('Speech is on.');
  await child.evaluate(()=>{const w=window as any;w.__nativeMode='error';w.__deadsignal.announce('Second fallback line');});
  await expect.poll(()=>child.evaluate(()=> (window as any).__deadsignal.speech.statusText()))
    .toBe('Speech stopped working in this browser session. All information is shown as text.');
  const counts=await child.evaluate(()=>{const w=window as any;return {hub:w.__hubCalls.length,native:w.__nativeCalls.length};});
  expect(counts.native).toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
});
