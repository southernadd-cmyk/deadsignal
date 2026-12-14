import { expect, test, type Page } from '@playwright/test';

async function fixture(page: Page, parking: 'off'|'chosen'|'auto', brake=true) {
  await page.route('**/hub-fixture.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
  NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,inputSensitivityIndex:0,waitForSpeech:false,spaceBrake:${brake},parking:'${parking}',loopsBeforeParking:1});
  NarbeVoiceManager.updateSettings({ttsEnabled:false});
  localStorage.setItem('deadsignal.settings.v1',JSON.stringify({version:1,graphicsEnabled:false}));
  </script><iframe title="Dead Signal" src="/" style="width:100%;height:90vh"></iframe></body></html>`}));
  await page.goto('/hub-fixture.html');
  const frame=page.frameLocator('iframe');
  await expect(frame.locator('#app')).toHaveAttribute('data-screen','title');
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
  await child.evaluate(()=>window.focus());
  const state=()=>child.evaluate(()=>{const a=(window as any).__deadsignal;return {id:a.scanner.currentId,parked:a.scanner.parked,braked:a.scanner.braked,screen:document.querySelector('#app')?.getAttribute('data-screen')};});
  return {state,child};
}
test('Hub Space Brake freezes focus; second tap resumes without selection',async({page})=>{
  const {state}=await fixture(page,'off');
  await expect.poll(async()=>!!(await state()).id).toBe(true);
  await page.keyboard.press('Space');
  await expect.poll(state).toMatchObject({braked:true,screen:'title'});
  const id=(await state()).id;
  await page.waitForTimeout(1300);
  expect(await state()).toMatchObject({id,braked:true,screen:'title'});
  await page.keyboard.press('Space');
  await expect.poll(state).toMatchObject({braked:false,screen:'title'});
  await expect.poll(async()=>(await state()).id).not.toBe(id);
});
test('Hub chosen parking opens parked; Enter starts scan and blank Enter parks',async({page})=>{
  const {state}=await fixture(page,'chosen');
  await expect.poll(state).toMatchObject({parked:true,id:null});
  await page.keyboard.press('Space');
  expect(await state()).toMatchObject({parked:true,id:null,screen:'title'});
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await expect.poll(state).toMatchObject({parked:false,screen:'title'});
  await expect.poll(async()=>(await state()).id,{timeout:20000,intervals:[50]}).toBe(null);
  await page.keyboard.press('Enter');
  await expect.poll(state).toMatchObject({parked:true,id:null,screen:'title'});
});
test('Hub automatic parking after a full loop',async({page})=>{
  const {state}=await fixture(page,'auto');
  await expect.poll(state).toMatchObject({parked:true,id:null});
  await page.keyboard.press('Enter');
  await expect.poll(state).toMatchObject({parked:false,screen:'title'});
  await expect.poll(state,{timeout:20000}).toMatchObject({parked:true,id:null,screen:'title'});
});
test('Hub blank step with parking and brake off never selects; Space is not a select key',async({page})=>{
  const {state}=await fixture(page,'off',false);
  await expect.poll(async()=>!!(await state()).id).toBe(true);
  await page.keyboard.press('Space');
  expect(await state()).toMatchObject({braked:false,screen:'title'});
  await expect.poll(async()=>(await state()).id,{timeout:20000,intervals:[50]}).toBe(null);
  await page.keyboard.press('Enter');
  expect(await state()).toMatchObject({parked:false,screen:'title'});
});
