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
