import { expect, test } from '@playwright/test';

test('hub profiles load their own expedition and settings, preserving standalone saves', async ({page})=>{
 const p1='a'.repeat(32),p2='b'.repeat(32),prefix=(id:string)=>'switch-hub-save-v1:'+id+':deadsignal:';
 await page.route('**/switch/',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
 NarbeScanManager.updateSettings({autoScan:false,scanSpeedIndex:1,inputSensitivityIndex:0});
 NarbeVoiceManager.updateSettings({ttsEnabled:false});
 </script><iframe title="Dead Signal" style="width:100%;height:90vh"></iframe></body></html>`}));
 await page.goto('/switch/');
 await page.evaluate(()=>localStorage.setItem('deadsignal.settings.v1',JSON.stringify({firstLaunchDone:true,musicVolume:0.9})));
 const frame=page.frameLocator('iframe');
 const launch=async(id:string)=>{
  await page.locator('iframe').evaluate((f,id)=>{(f as HTMLIFrameElement).src='/?hubProfile='+id},id);
  await expect(frame.locator('#app')).toHaveAttribute('data-screen','title');
 };
 const read=(key:string)=>page.evaluate(key=>localStorage.getItem(key),key);
 const start=async()=>{
  await frame.locator('[data-id="title-new"]').click();
  await frame.locator('[data-id="launch-start"]').click();
 };
 await launch(p1);
 await expect(frame.locator('[data-id="title-continue"]')).toBeDisabled();
 await start();
 const first=await read(prefix(p1)+'expedition:current');expect(first).not.toBeNull();
 const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
 await child.evaluate(()=> (window as any).__deadsignal.updateSettings({musicVolume:0.15}));
 await launch(p2);
 await expect(frame.locator('[data-id="title-continue"]')).toBeDisabled();
 await start();
 expect(await read(prefix(p2)+'expedition:current')).not.toBeNull();
 await launch(p1);
 await expect(frame.locator('[data-id="title-continue"]')).toBeEnabled();
 expect(await read(prefix(p1)+'expedition:current')).toBe(first);
 expect(await child.evaluate(()=> (window as any).__deadsignal.settings.musicVolume)).toBe(0.15);
 expect(JSON.parse((await read('deadsignal.settings.v1'))!).musicVolume).toBe(0.9);
 expect(await read('deadsignal.save.expedition.current')).toBeNull();
});
