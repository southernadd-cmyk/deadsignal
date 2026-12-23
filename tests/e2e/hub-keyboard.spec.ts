import { expect, test, type Page } from '@playwright/test';

// Keep the very same journey for the local Vite build and the deployed game.
const gamePath = process.env.DS_PUBLISHED === '1' ? '/deadsignal/' : '/';
const profile = '0123456789abcdef0123456789abcdef';
const prefix = 'switch-hub-save-v1:' + profile + ':deadsignal:';

async function fixture(page: Page) {
  await page.route('**/switch/', route => route.fulfill({contentType:'text/html',body:`<!doctype html><html data-scan-exclude><body>
  <script src="${gamePath}vendor/narbe-choice-voice.js"></script><script>
  NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,inputSensitivityIndex:0,waitForSpeech:false,spaceBrake:true,parking:'chosen'});
  NarbeVoiceManager.updateSettings({ttsEnabled:false});
  localStorage.setItem('${prefix}settings',JSON.stringify({version:1,graphicsEnabled:false,textSize:18}));
  </script><button id="launch">Launch using keyboard</button><iframe title="Dead Signal" src="about:blank" style="width:100%;height:88vh"></iframe><button id="switch">Launch using switches</button>
  <script>
  const frame=document.querySelector('iframe');
  const launch=document.querySelector('#launch');
  launch.onclick=()=>{frame.src='${gamePath}?hubKeyboard=1&hubProfile=${profile}'};
  document.querySelector('#switch').onclick=()=>{frame.src='${gamePath}?hubProfile=${profile}'};
  window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.action==='focusBackButton'){frame.src='about:blank';launch.focus()}});
  </script></body></html>`}));
  await page.goto('/switch/');
  await page.locator('#launch').focus();
  await page.keyboard.press('Enter');
  const frame=page.frameLocator('iframe');
  await expect(frame.locator('#app')).toHaveAttribute('data-screen','title');
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())!;
  const active=()=>child.evaluate(()=>document.hasFocus()?(document.activeElement as HTMLElement)?.dataset.id??null:null);
  const button=(id:string)=>frame.locator('button[data-id="'+id+'"]');
  const focus=async(id:string)=>{
    await expect(button(id)).toBeVisible();
    for(let i=0;i<35;i++){
      if(await active()===id)return;
      await page.keyboard.press('Tab');
    }
    throw Error('Tab could not reach '+id);
  };
  const go=async(id:string,key='Enter')=>{
    for(let i=0;i<6&&!await button(id).count();i++){
      await focus('__more');
      await page.keyboard.press('Enter');
    }
    await focus(id);
    await page.keyboard.press(key);
  };
  const screen=(id:string)=>expect(frame.locator('#app')).toHaveAttribute('data-screen',id);
  const save=()=>child.evaluate(k=>localStorage.getItem(k),prefix+'expedition:current');
  return {frame,child,active,button,focus,go,screen,save};
}

test('trusted Hub native keyboard: settings, tutorial, expedition, dialogs, save and relaunch',async({page})=>{
  const {frame,child,active,button,focus,go,screen,save}=await fixture(page);
  await expect(frame.locator('html')).toHaveAttribute('data-keyboard-navigation','true');
  await focus('title-new');
  await page.keyboard.press('Tab');
  await expect.poll(active).toBe('title-tutorial');
  await page.keyboard.press('Shift+Tab');
  await expect.poll(active).toBe('title-new');
  await expect.poll(()=>button('title-new').evaluate(b=>b.matches(':focus-visible')&&parseFloat(getComputedStyle(b).outlineWidth)>=3)).toBe(true);
  await page.waitForTimeout(2300);
  await expect.poll(active).toBe('title-new');
  await expect(frame.locator('.is-scan-focus')).toHaveCount(0);
  await expect(button('__pausescan')).toHaveCount(0);
  await go('title-settings','Space');
  await screen('settings');
  await expect(button('set-mode')).toHaveCount(0);
  await expect(button('set-g-controls')).toHaveCount(0);
  await expect(button('set-g-timing')).toHaveCount(0);
  await go('set-g-display');
  await focus('set-text');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(button('set-text')).toContainText('22px');
  await expect.poll(active).toBe('set-text');
  await go('__back');
  await expect.poll(active).toBe('set-g-display');
  await go('set-back');
  await screen('title');
  await expect.poll(active).toBe('title-settings');
  await go('title-tutorial');
  await screen('practice');
  await go('prac-a','Space');
  await go('prac-title');
  await screen('title');
  expect(await save()).toBeNull();
  await go('title-new');
  await screen('launch');
  await go('launch-diff');
  await go('__back');
  await expect.poll(active).toBe('launch-diff');
  // The full campaign opens with an authored arrival encounter; choose the
  // short expedition explicitly to exercise the bridge starting flow.
  await go('launch-mode');
  await go('launch-m-slice');
  await go('launch-start');
  await screen('opening');
  await go('opening-skip');
  await screen('game-bridge');
  await expect.poll(async()=>!!(await save())).toBe(true);
  await go('__reader-open');
  await go('__reader-close');
  await expect.poll(active).toBe('__reader-open');
  await go('br-nav');
  await screen('game-nav');
  await go('back-main');
  await screen('game-bridge');
  await expect.poll(active).toBe('br-nav');
  if(process.env.DS_PUBLISHED==='1') await test.info().attach('published-keyboard-bridge',{body:await page.screenshot(),contentType:'image/png'});
  await go('br-pause');
  await screen('game-pause');
  const before=await save();
  await focus('pa-abandon');
  await page.keyboard.down('Enter');
  await expect.poll(active).toBe('confirm-cancel');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(button('confirm-cancel')).toBeVisible();
  await go('confirm-cancel','Space');
  await expect.poll(active).toBe('pa-abandon');
  expect(await save()).toBe(before);
  await go('pa-quit');
  await screen('title');
  const saved=await save();
  expect(saved).not.toBeNull();
  expect(await child.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBeNull();
  await go('title-exit-hub');
  await go('confirm-ok');
  await expect(page.locator('#launch')).toBeFocused();
  await expect.poll(()=>child.url()).toBe('about:blank');
  await page.keyboard.press('Space');
  await screen('title');
  await go('title-continue');
  await screen('game-bridge');
  expect(await save()).toBe(saved);
  expect(await page.evaluate(()=>{const p=(window as any).NarbeScanManager.getSettings();return {autoScan:p.autoScan,parking:p.parking,spaceBrake:p.spaceBrake}})).toEqual({autoScan:true,parking:'chosen',spaceBrake:true});
  // Relaunch the very same profile as a switch user: chosen parking must resume.
  await page.locator('#switch').focus();
  await page.keyboard.press('Enter');
  await screen('title');
  await expect(frame.locator('html')).not.toHaveAttribute('data-keyboard-navigation','true');
  await expect.poll(()=>child.evaluate(()=> (window as any).__deadsignal.scanner.parked)).toBe(true);
  await expect(button('title-continue')).toBeVisible();
});

test('standalone query cannot activate Hub keyboard mode',async({page})=>{
  await page.goto(gamePath+'?hubKeyboard=1');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-keyboard-navigation','true');
});

// Capability advertisement is part of the built and published release, not
// just the receiver source. Every existing compatibility flag must remain intact.
test('published manifest advertises native Hub keyboard and profile saves',async({request})=>{
  const response=await request.get(gamePath+'hub.config.json');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({
    schemaVersion:1,id:'deadsignal',launchPath:'./',keyboardNavigation:1,profileSaves:1,
    standalone:true,hubs:{switch:true,benny:false}
  });
});


// Reproduce the visual-audit conditions in the actual receiver iframe,
// including activating controls under stress rather than only taking PNGs.
for(const mode of ['narrow','enlarged'] as const) test('WCAG V01/V02 '+mode+' settings, pause and confirmation remain operable',async({page})=>{
  const {frame,child,active,button,focus,go,screen,save}=await fixture(page);
  // Reach the original settings checkpoint using the normal 22px preference.
  await go('title-settings');await go('set-g-display');await go('set-text');
  await expect(button('set-text')).toContainText('22px');
  // Fix the child viewport directly: 320 CSS px is the reflow reference;
  // 1432 x 842 reproduces the successful Hub visual audit's desktop frame.
  const size=mode==='narrow'?{width:320,height:670}:{width:1432,height:842};
  async function resize(s:{width:number;height:number}){
    await page.setViewportSize({width:s.width+16,height:s.height+100});
    await page.locator('iframe').evaluate((e,v)=>{e.style.width=v.width+'px';e.style.height=v.height+'px'},s);
    await expect.poll(()=>child.evaluate(()=>[innerWidth,innerHeight])).toEqual([s.width,s.height]);
  }
  await resize(size);
  async function probe(on:boolean){
    if(mode!=='enlarged') return;
    await child.evaluate(enable=>{
      const marker='data-wcag-fixture-size';
      for(const e of document.querySelectorAll<HTMLElement>('['+marker+']')) {
        e.style.removeProperty('font-size');
        e.removeAttribute(marker);
      }
      if(!enable)return;
      const targets=[...document.body.querySelectorAll<HTMLElement>('*')].filter(e=>
        e instanceof HTMLElement&&e.getClientRects().length&&getComputedStyle(e).visibility==='visible'&&
        [...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent?.trim()));
      const sizes=targets.map(e=>[e,parseFloat(getComputedStyle(e).fontSize)] as const);
      for(const [e,size] of sizes){e.setAttribute(marker,String(size));e.style.setProperty('font-size',size*2+'px','important')}
    },on);
  }
  async function inspect(name:string,modal=false){
    await page.screenshot(); // compositor barrier, as in Hub visual probe
    const result=await child.evaluate(isModal=>{
      const root=isModal?document.querySelector('.modal-backdrop:last-child .modal'):document.querySelector('#layout');
      const commands=[...root!.querySelectorAll<HTMLElement>(isModal?'.modal-menu [data-scan]':'#menu [data-scan],#scanbar [data-scan]')];
      const failures=commands.flatMap(e=>{
        const r=e.getBoundingClientRect();
        const clips=[...e.querySelectorAll<HTMLElement>('.act-label,.act-desc,.act-reason')].filter(x=>x.getClientRects().length).filter(x=>{
          const q=x.getBoundingClientRect();return q.top<r.top-1||q.bottom>r.bottom+1||q.left<r.left-1||q.right>r.right+1||x.scrollHeight>x.clientHeight+2;
        }).map(x=>x.textContent);
        return r.width<24||r.height<24||r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||clips.length?
          [{id:e.dataset.id,rect:r.toJSON(),clips}]:[];
      });
      const markers=[...root!.querySelectorAll<HTMLElement>('[data-wcag-fixture-size]')];
      const menuRows=new Set(commands.filter(e=>e.closest('#menu')).map(e=>Math.round(e.getBoundingClientRect().top))).size;
      return {count:commands.length,failures,menuRows,targets:markers.length,verified:markers.filter(e=>Math.abs(parseFloat(getComputedStyle(e).fontSize)-2*Number(e.dataset.wcagFixtureSize))<.15).length,
        scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],viewport:[innerWidth,innerHeight]};
    },modal);
    await test.info().attach(name,{body:await page.screenshot(),contentType:'image/png'});
    expect(result.count).toBeGreaterThan(0);
    expect(result.failures,JSON.stringify(result)).toEqual([]);
    if(name==='game-pause-enlarged') expect(result.menuRows,'Six wide pause commands must remain on two rows').toBe(2);
    if(mode==='enlarged'){expect(result.targets).toBeGreaterThan(0);expect(result.verified).toBe(result.targets)}
    expect(result.scroll[0]).toBeLessThanOrEqual(result.viewport[0]+1);
    expect(result.scroll[1]).toBeLessThanOrEqual(result.viewport[1]+1);
  }
  await probe(true);await inspect('display-settings-'+mode);
  // Tab through all choices, including the reader stop, with no manual scroll.
  await focus('set-text');await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
  await expect.poll(active).toBe('set-text');
  await focus('__more');await page.keyboard.press('Enter');
  await probe(true);await inspect('display-settings-page-two-'+mode);
  await go('__back');await probe(false);
  await go('__reader-open');await expect(frame.locator('.reader-sheet')).toBeVisible();
  await go('__reader-close');await resize({width:1272,height:665});await go('set-back');await screen('title');
  await go('title-new');await go('launch-mode');await go('launch-m-slice');await go('launch-start');
  await screen('opening');await go('opening-skip');await screen('game-bridge');
  // Navigate to a real jump confirmation; cancel without moving or spending supplies.
  await go('br-nav');await screen('game-nav');
  await resize(size);
  const route=await frame.locator('#menu button[data-id^="nav-"][data-scan]').first().getAttribute('data-id');
  expect(route).not.toBeNull();
  const prior=await save();await go(route!);await expect(button('confirm-cancel')).toBeVisible();
  if(mode==='narrow')await inspect('jump-confirmation-narrow',true);
  await go('confirm-cancel');expect(await save()).toBe(prior);
  await go('back-main');await go('br-pause');await screen('game-pause');
  await probe(true);await inspect('game-pause-'+mode);
  await focus('__reader-open');await expect.poll(active).toBe('__reader-open');
  await focus('pa-help');await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
  await expect.poll(active).toBe('pa-help');
  await go('pa-abandon');await expect(button('confirm-cancel')).toBeVisible();
  await go('confirm-cancel');expect(await save()).toBe(prior);
  await go('pa-quit');await screen('title');expect(await save()).not.toBeNull();
});
