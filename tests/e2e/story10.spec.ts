import { test, expect } from '@playwright/test';
import { createServer } from 'vite';
import type { App } from '../../src/ui/app';
import type { GameState } from '../../src/engine/types';

test('STORY10a replay mission transmissions inside the game viewport',async({page})=>{
  test.skip(process.env.DS_PUBLISHED==='1','Local source instrumentation only');
  // Serve the same UI modules and styles without adding test APIs to the deployed bundle.
  const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});
  try{
    await server.listen();
    await page.goto(server.resolvedUrls!.local[0]);
    await page.waitForFunction(()=> '__deadsignal' in window);
    for(const [width,height] of [[1366,768],[844,390]]){
      await page.setViewportSize({width,height});
      const report=await page.evaluate(async()=>{
        const app=(window as unknown as {__deadsignal:App}).__deadsignal;
        const source=(url:string)=>import(url);
        const {missionScreen}:typeof import('../../src/ui/screens/game')=await source('/src/ui/screens/game.ts');
        const {replayRoutes}:typeof import('../routeAudit')=await source('/tests/routeAudit.ts');
        await document.fonts.ready;
        const checked=new Set<string>(),failures:string[]=[];
        const inspect=(s:GameState)=>{
          const scene=s.director!.cursor.node,key='mission:'+scene;
          for(let i=0;i<100;i++){
            app.ui[key]=i;
            const view=missionScreen(app,s);
            const line=view.intro!;
            const id=scene+' '+line;
            if(!checked.has(id)){
              checked.add(id);
              app.go(()=>view);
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
                if(clipped)failures.push('Clipped '+id);
              }
            }
            if(!view.menu.some(item=>item.id==='mission-next'))return;
          }
          throw Error('Unbounded transmission '+scene);
        };
        replayRoutes(inspect);
        return {count:checked.size,failures};
      });
      expect(report.count).toBeGreaterThan(100);
      expect.soft(report.failures,width+'x'+height+' / '+report.count+' distinct scene lines').toEqual([]);
    }
  }finally{await server.close();}
});
