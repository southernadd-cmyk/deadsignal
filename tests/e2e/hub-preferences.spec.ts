import { expect, test } from '@playwright/test';

test('Hub frame inherits preferences and responds to live parent updates', async ({page})=>{
  await page.route('**/hub-fixture.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
  NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:2,inputSensitivityIndex:2,waitForSpeech:true,spaceBrake:true,parking:'chosen'});
  NarbeVoiceManager.updateSettings({ttsEnabled:false,rate:1.2,volume:0.6});
  </script><iframe title="Dead Signal" src="/" style="width:100%;height:90vh"></iframe></body></html>`}));
  await page.goto('/hub-fixture.html');
  const frame=page.frameLocator('iframe');
  await expect(frame.locator('#app')).toHaveAttribute('data-screen','title');
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
  const settings=()=>child.evaluate(()=>{const a=(window as any).__deadsignal;return {hub:a.hubIntegrated,...a.settings};});
  await expect.poll(settings).toMatchObject({hub:true,firstLaunchDone:true,inputMode:'one',scanIntervalMs:3000,debounceMs:200,holdScanForSpeech:true,speechEnabled:false,speechRate:1.2,speechVolume:0.6,oneSwitchKeys:['Enter','NumpadEnter']});
  await page.evaluate(()=>{(window as any).NarbeScanManager.updateSettings({autoScan:false,scanSpeedIndex:0,inputSensitivityIndex:1,waitForSpeech:false});(window as any).NarbeVoiceManager.updateSettings({ttsEnabled:true,rate:0.9,volume:0.4});});
  await expect.poll(settings).toMatchObject({inputMode:'two',scanIntervalMs:1000,debounceMs:100,holdScanForSpeech:false,speechEnabled:true,speechRate:0.9,speechVolume:0.4});
  await child.evaluate(()=>{(window as any).__deadsignal.updateSettings({debounceMs:300,scanIntervalMs:4000,speechEnabled:false});});
  await expect.poll(()=>page.evaluate(()=>({scan:(window as any).NarbeScanManager.getSettings(),voice:(window as any).NarbeVoiceManager.getSettings()}))).toMatchObject({scan:{inputSensitivity:300,scanInterval:4000},voice:{ttsEnabled:false}});
});


test('Switch Game Hub display preferences are temporary and validated', async ({page})=>{
  await page.route('**/switch/', route=>route.fulfill({contentType:'text/html',body:'<!doctype html><iframe src="/" style="width:100%;height:90vh"></iframe>'}));
  await page.goto('/switch/');
  const frame=page.frameLocator('iframe');
  await expect(frame.locator('#app')).toBeVisible();
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
  await child.waitForFunction(()=>!!(window as any).__deadsignal);
  await child.evaluate(()=>{(window as any).__deadsignal.updateSettings({highContrast:false,textSize:18,reducedMotion:false});});
  const send=async(settings:object)=>page.evaluate(s=>document.querySelector('iframe')!.contentWindow!.postMessage({type:'switch-hub-display-settings-changed',settings:s},location.origin),settings);
  await send({highContrast:true,largeText:true,reducedMotion:true,highlight:'pink'});
  await expect(frame.locator('html')).toHaveAttribute('data-hub-highlight','pink');
  await expect(frame.locator('html')).toHaveClass(/\bhc\b/);
  await expect(frame.locator('html')).toHaveClass(/reduce-motion/);
  await expect(frame.locator('html')).toHaveCSS('font-size','26px');
  await child.evaluate(()=>{(window as any).__deadsignal.updateSettings({speechRate:1.2});});
  await expect.poll(()=>child.evaluate(()=>JSON.parse(localStorage.getItem('deadsignal.settings.v1')||'{}').textSize)).toBe(18);
  await send({highContrast:false,largeText:false,reducedMotion:false,highlight:'invalid'});
  await expect(frame.locator('html')).toHaveAttribute('data-hub-highlight','pink');
  await send({highContrast:false,largeText:false,reducedMotion:false,highlight:'cyan'});
  await expect(frame.locator('html')).toHaveAttribute('data-hub-highlight','cyan');
  await expect(frame.locator('html')).not.toHaveClass(/\bhc\b/);
  await expect(frame.locator('html')).toHaveCSS('font-size','18px');
});
