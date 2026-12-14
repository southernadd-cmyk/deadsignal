import {expect,test} from '@playwright/test';

for(const speaker of [true,false]){
  test('Hub help uses '+(speaker?'communication speaker':'forced local speech')+' and releases scanning',async({page})=>{
    await page.route('**/hub-fixture.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
    NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,waitForSpeech:true,parking:'off'});
    NarbeVoiceManager.updateSettings({ttsEnabled:false});
    window.helpCalls=[];
    window.NarbeCommunicationSpeech={help(fallback,text){
      window.helpCalls.push(text);
      if(!${speaker})return fallback();
      let finish;const finished=new Promise(r=>finish=r);window.finishHelp=()=>finish({reason:'ended',started:true});
      return {finished,cancel:window.finishHelp};
    }};
    </script><iframe title="Dead Signal" src="/" style="width:100%;height:90vh"></iframe></body></html>`}));
    await page.goto('/hub-fixture.html');
    await expect(page.frameLocator('iframe').locator('#app')).toHaveAttribute('data-screen','title');
    const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
    await child.evaluate(()=>{
      window.focus();
      const w=window as any;
      w.helpSpeech=[];
      w.NarbeVoiceManager.speak=(text:string,opts:any)=>{
        w.helpSpeech.push({text,force:opts.force});
        let finish:(v:unknown)=>void=()=>{};
        const finished=new Promise(r=>finish=r);
        w.finishHelp=()=>finish({reason:'end',started:true});
        return {finished,cancel:w.finishHelp};
      };
      void w.__deadsignal.callForHelp();
    });
    await expect.poll(()=>page.evaluate(()=> (window as any).helpCalls)).toEqual(['I need help, please! I need help, please!']);
    const held=()=>child.evaluate(()=> (window as any).__deadsignal.scanner.isHeld('speech'));
    expect(await held()).toBe(true);
    const speech=await child.evaluate(()=> (window as any).helpSpeech);
    if(speaker)expect(speech).toEqual([]);
    else expect(speech).toContainEqual({text:'I need help, please! I need help, please!',force:true});
    if(speaker)await page.evaluate(()=> (window as any).finishHelp());
    else await child.evaluate(()=> (window as any).finishHelp());
    await expect.poll(held).toBe(false);
  });
}
