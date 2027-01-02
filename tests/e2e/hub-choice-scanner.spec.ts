import { expect, test, type Page } from '@playwright/test';

async function fixture(page: Page, parking: 'off'|'chosen'|'auto', brake=true,auto=true) {
  await page.route('**/hub-fixture.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><script src="/vendor/narbe-choice-voice.js"></script><script>
  NarbeScanManager.updateSettings({autoScan:${auto},scanSpeedIndex:0,inputSensitivityIndex:0,waitForSpeech:false,spaceBrake:${brake},parking:'${parking}',loopsBeforeParking:1});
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

test('Hub step mode reverses on held Space and consumes release',async({page})=>{
  const {state,child}=await fixture(page,'off',false,false);
  await expect.poll(state).toMatchObject({id:null});
  const ids=await child.evaluate(()=> (window as any).__deadsignal.scanner.items().map((e:HTMLElement)=>e.dataset.id));
  await page.keyboard.down('Space');
  await expect.poll(async()=>(await state()).id).toBe(ids.at(-1));
  await page.keyboard.up('Space');
  expect((await state()).id).toBe(ids.at(-1));
  await page.waitForTimeout(150);
  await page.keyboard.press('Space');
  await expect.poll(state).toMatchObject({id:null,screen:'title'});
});
test('Hub cancellation consumes pending select without activation',async({page})=>{
  const {state,child}=await fixture(page,'off',false,false);
  await page.keyboard.press('Space');
  await expect.poll(async()=>!!(await state()).id).toBe(true);
  await page.waitForTimeout(150);
  await page.keyboard.down('Enter');
  await child.evaluate(()=>window.dispatchEvent(new Event('narbe-input-cancelled')));
  await page.keyboard.up('Enter');
  expect((await state()).screen).toBe('title');
  await page.waitForTimeout(150);
  await page.keyboard.press('Space');
  expect((await state()).screen).toBe('title');
});

test('Hub Back restores the parent group without parking again',async({page})=>{
  const {state,child}=await fixture(page,'chosen');
  await expect.poll(state).toMatchObject({parked:true,id:null});
  const activate=async(id:string)=>child.evaluate(id=>{
    const a=(window as any).__deadsignal;
    const el=a.scanner.items().find((e:HTMLElement)=>e.dataset.id===id);
    if(!el)throw Error('Missing scannable choice '+id);
    a.scanner.follow(el);
    a.scanner.select();
  },id);
  await activate('title-settings');
  await expect.poll(state).toMatchObject({screen:'settings'});
  await activate('set-g-display');
  await expect.poll(state).toMatchObject({parked:true,id:null});
  await activate('__back');
  await expect.poll(state).toMatchObject({id:'set-g-display',parked:false,screen:'settings'});
});

test('Hub settings expose only supported input controls',async({page})=>{
  const {child}=await fixture(page,'off',false,false);
  const menu=async(id:string)=>child.evaluate(id=>{
    const a=(window as any).__deadsignal;
    const el=a.scanner.items().find((e:HTMLElement)=>e.dataset.id===id);
    if(!el)throw Error('Missing choice '+id);
    a.activateEl(el);
  },id);
  const ids=()=>child.evaluate(()=>Array.from(document.querySelectorAll('#menu [data-id]')).map(e=>e.getAttribute('data-id')));
  await menu('title-settings');
  await menu('set-g-controls');
  expect(await ids()).toContain('set-test');
  expect(await ids()).not.toContain('set-add-one');
  await menu('__back');
  await menu('set-g-timing');
  expect(await ids()).toContain('set-hub-sensitivity');
  expect(await ids()).not.toContain('set-firstDwellMs-up');
  expect(await ids()).not.toContain('set-twoSwitchAutoAdvance');
});

test('Hub exit dialog honours Cancel preference and brake shows Resume',async({page})=>{
  const {state,child}=await fixture(page,'chosen');
  await expect.poll(state).toMatchObject({parked:true,id:null});
  const activate=async(id:string)=>child.evaluate(id=>{
    const a=(window as any).__deadsignal;
    const el=a.scanner.items().find((e:HTMLElement)=>e.dataset.id===id);
    if(!el)throw Error('Missing scannable choice '+id);
    a.scanner.follow(el);
    a.scanner.select();
  },id);
  await activate('title-exit-hub');
  await expect(child.locator('[data-id="confirm-cancel"]')).toBeVisible();
  await expect.poll(state).toMatchObject({id:'confirm-cancel',parked:false,braked:false});
  // The Hub input guard blocks (and consumes) an Enter keydown within the
  // input-sensitivity window after a Space release: 50ms at index 0 in this
  // fixture. Under CI load the queued key handlers can run back-to-back, so
  // synchronise on the actual Space keyup reaching the game, then let the
  // guard window expire before pressing Enter. Without this the Enter is
  // swallowed, Cancel is never selected and the brake stays latched.
  await child.evaluate(()=>{
    (window as any).__spaceReleased=new Promise(resolve=>
      window.addEventListener('keyup',e=>{if(e.code==='Space')resolve(true);},{capture:true,once:true}));
  });
  await page.keyboard.press('Space');
  await child.evaluate(()=>(window as any).__spaceReleased);
  await expect.poll(state).toMatchObject({id:'confirm-cancel',braked:true});
  await expect(child.locator('[data-id="__pausescan"] .act-label')).toHaveText('Resume scanning');
  await page.waitForTimeout(75);
  await page.keyboard.press('Enter');
  await expect.poll(state).toMatchObject({screen:'title',braked:false});
  await expect(child.locator('[data-id="confirm-cancel"]')).toHaveCount(0);
  const ids=await child.evaluate(()=> (window as any).__deadsignal.scanner.items().map((e:HTMLElement)=>e.dataset.id));
  expect(ids).toContain('__pausescan');
  await expect(child.locator('[data-id="__pausescan"] .act-label')).toHaveText('Pause scanning');
});

test('Hub manual Pause becomes Resume in the scan list and Enter resumes',async({page})=>{
  const {state,child}=await fixture(page,'off');
  await expect.poll(async()=>!!(await state()).id).toBe(true);
  await child.evaluate(()=>{
    const a=(window as any).__deadsignal;
    const el=a.scanner.items().find((e:HTMLElement)=>e.dataset.id==='__pausescan');
    a.scanner.follow(el);a.scanner.select();
  });
  await expect(child.locator('[data-id="__pausescan"] .act-label')).toHaveText('Resume scanning');
  await expect.poll(state).toMatchObject({id:'__pausescan'});
  await page.keyboard.press('Enter');
  await expect(child.locator('[data-id="__pausescan"] .act-label')).toHaveText('Pause scanning');
});

// CSS viewport equivalent of a short (320 x 256) zoomed Hub host. The
// embedded game is even shorter. Every actual highlighted essential action
// must be rendered, and activating it must not require pointer/scroll input.
for(const auto of [false,true])test('Extreme reflow follows '+(auto?'one':'two')+'-switch settings and pause choices',async({page})=>{
  await page.setViewportSize({width:1280,height:720});
  const {state,child}=await fixture(page,'off',false,auto);
  const choose=async(id:string,check=false)=>{
    if(auto)await expect.poll(async()=>(await state()).id,{timeout:30000,intervals:[50]}).toBe(id);
    else for(let i=0;i<40&&(await state()).id!==id;i++){await page.keyboard.press('Space');await page.waitForTimeout(120)}
    expect((await state()).id).toBe(id);
    if(check){
      const visible=await child.locator('button[data-id="'+id+'"]').evaluate(el=>{
        const r=el.getBoundingClientRect(),p=el.closest('#panel')!.getBoundingClientRect(),t=document.createRange();t.selectNodeContents(el);
        const lines=Array.from(t.getClientRects()).filter(a=>a.width&&a.height);
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return r.top>=p.top-1&&r.bottom<=p.bottom+1&&r.top>=-1&&r.bottom<=innerHeight+1&&r.width>24&&r.height>=64&&!!hit&&(hit===el||el.contains(hit))&&lines.every(a=>a.left>=r.left-1&&a.right<=r.right+1&&a.top>=r.top-1&&a.bottom<=r.bottom+1);
      });
      expect(visible,id+' must be fully readable and visible without manual scrolling').toBe(true);
    }
    await page.keyboard.press('Enter');await page.waitForTimeout(120);
  };
  await choose('title-settings');await choose('set-g-display');
  await page.setViewportSize({width:320,height:200});
  await choose('set-text',true);await choose('set-graphicsEnabled',true);await choose('__more',true);await choose('__back',true);await choose('set-back',true);
  await page.setViewportSize({width:1280,height:720});
  for(const id of ['title-new','launch-mode','launch-m-slice','launch-start','opening-skip','br-pause'])await choose(id);
  await page.setViewportSize({width:320,height:200});
  await choose('pa-quit',true);await expect.poll(state).toMatchObject({screen:'title'});
});
