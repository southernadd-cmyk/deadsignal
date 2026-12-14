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
