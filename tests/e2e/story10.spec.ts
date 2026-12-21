import { test, expect } from '@playwright/test';
import { createServer } from 'vite';
import type { App } from '../../src/ui/app';
import type { GameState } from '../../src/engine/types';

for(const [width,height,size] of [[1366,768,0],[844,390,0],[1366,768,26]]){
test('STORY10c visible transmissions '+width+'x'+height+' text '+(size||'default'),async({page})=>{
  test.skip(process.env.DS_PUBLISHED==='1','Local source instrumentation only');
  // Serve the same UI modules and styles without adding test APIs to the deployed bundle.
  const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});
  try{
    await server.listen();
    await page.goto(server.resolvedUrls!.local[0]);
    await page.waitForFunction(()=> '__deadsignal' in window);
    {
      await page.setViewportSize({width,height});
      const report=await page.evaluate(async(textSize)=>{
        const app=(window as unknown as {__deadsignal:App}).__deadsignal;
        const source=(url:string)=>import(url);
        if(textSize===26)app.updateSettings({textSize:26});
        app.scanner.setPaused(false);
        const {missionScreen,endingTransmissionScreen,tacticalBriefingScreen}:typeof import('../../src/ui/screens/game')=await source('/src/ui/screens/game.ts');
        const {replayRoutes}:typeof import('../routeAudit')=await source('/tests/routeAudit.ts');
        await document.fonts.ready;
        const checked=new Set<string>(),failures:string[]=[];
        const endings=new Set<string>(),states:GameState[]=[];
        let selections=0,combat=0;
        const collect=(s:GameState)=>{states.push(s);};
        replayRoutes(collect,collect);
        for(const s of states){
          const scene=s.director!.cursor.node;
          const ending=s.phase==='ended',battle=s.phase==='combat';
          if(ending)endings.add(scene);
          const key=ending?'mission:ending-index':battle?'mission:tactical-briefing':'mission:'+scene;
          const next=ending?'db-ending-next':battle?'tactical-next':'mission-next';
          const screen=()=>ending?endingTransmissionScreen(app,s):battle?tacticalBriefingScreen(app,s):missionScreen(app,s);
          if(battle)combat++;
          for(let i=0;i<100;i++){
            app.ui[key]=i;
            const view=screen();
            const line=view.intro!;
            if(!line)throw Error('Empty transmission '+scene);
            const id=scene+' '+line+(view.menu.some(item=>item.id===next)?' [continue]':' [last]');
            if(!checked.has(id)){
              checked.add(id);
              app.go(screen);
              const p=document.querySelector<HTMLElement>('#app .opening-narrative');
              if(!p||p.textContent!==line||!p.checkVisibility({visibilityProperty:true,opacityProperty:true})){
                failures.push('Missing '+id);
              }else{
                const range=document.createRange();
                range.selectNodeContents(p);
                const r=range.getBoundingClientRect();
                let clipped=!r.height||r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1;
                for(let el:HTMLElement|null=p;el;el=el.parentElement){
                  const box=el.getBoundingClientRect(),style=getComputedStyle(el);
                  if(style.overflowY!=='visible'&&(r.top<box.top-1||r.bottom>box.bottom+1))clipped=true;
                  if(style.overflowX!=='visible'&&(r.left<box.left-1||r.right>box.right+1))clipped=true;
                }
                // Check three points per wrapped line for an overlapping panel.
                for(const rect of range.getClientRects()){
                  if(!rect.width)continue;
                  for(const fraction of [.08,.5,.92]){
                    const hit=document.elementFromPoint(rect.left+rect.width*fraction,rect.top+rect.height/2);
                    if(!hit||(!p.contains(hit)&&!hit.contains(p)))clipped=true;
                  }
                }
                if(clipped)failures.push('Clipped '+id);
              }
              if(view.menu.some(item=>item.id===next)){
                const button=document.querySelector<HTMLButtonElement>('button[data-scan][data-id="'+next+'"]');
                if(!button)throw Error('No switch target '+id);
                app.scanner.follow(button);
                app.scanner.select();
                await Promise.resolve();
                if(app.ui[key]!==i+1)throw Error('Select failed '+id);
                selections++;
              }
            }
            if(!view.menu.some(item=>item.id===next))break;
            if(i===99)throw Error('Unbounded transmission '+scene);
          }
        }
        return {count:checked.size,failures,endings:endings.size,combat,selections};
      },size);
      expect(report.endings).toBe(5);
      expect(report.combat).toBeGreaterThan(0);
      expect(report.selections).toBeGreaterThan(100);
      expect(report.count).toBeGreaterThan(100);
      expect.soft(report.failures,width+'x'+height+' / '+report.count+' distinct scene lines').toEqual([]);
    }
  }finally{await server.close();}
});
}
