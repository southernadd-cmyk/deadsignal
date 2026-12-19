import * as P from '../../../src/presentation3d/index.mjs';
import campaign from '../../../content/dead-signal/campaign.content06.json' with {type:'json'};
const q=new URLSearchParams(location.search),scene=q.get('scene')??'bridge',bp=q.get('bp')??'wide',font=Number(q.get('font')??18),hc=q.get('hc')==='1',state=q.get('state')??'focus';
const root=document.querySelector('#root'),chip=document.querySelector('#chip'),zone=document.querySelector('#stage');
root.classList.add(bp);if(font>=32&&innerWidth>=1000)root.classList.add('large-text');if(hc)root.classList.add('hc');root.style.fontSize=font+'px';
const C=(id,label,target,disabled=false)=>({id,label,target,disabled});
const pause=C('pause','[Pause]');const crew=P.interiorPreset().crew;
const nav=P.navigationPreset(1),routes=nav.edges.filter(e=>e.visible&&e.from===nav.current);
const cardsByScene={
 title:[C('new','[New game]'),C('continue','[Continue]'),C('settings','[Settings]')],
 bridge:[C('br-nav','[Navigation]','bridge'),C('br-ship','[Ship]','reactor'),C('br-crew','[Crew]','crew-group'),C('br-dock','[Dock]','airlock'),pause],
 navigation:[...routes.map((e,i)=>C('route'+i,'[Route '+(i+1)+']',e.to,!e.available)),pause],
 jump:[C('skip','[Skip]'),pause],
 encounter:[C('talk','[Speak]','cast:mara'),C('leave','[Leave]'),pause],
 dock:[C('fuel','[Fuel]','fuel'),C('supplies','[Supplies]','supplies'),C('parts','[Parts]','parts'),C('hull','[Repair]','hull-plating'),C('hire','[Hire]','hire-candidate'),pause],
 combat:[C('attack','[Attack]','enemy'),C('defend','[Defend]','player:shield'),C('repair','[Repair]','player:reactor'),C('retreat','[Retreat]','player:engines'),C('commit','[Commit]','both'),pause],
 resolution:[C('skip','[Skip]'),pause],
 crew:[...crew.map(c=>C(c.id,c.name,c.id)),pause],
 debrief:[C('main','[Main menu]')]
};
const cards=cardsByScene[scene];if(!cards)throw Error('Unknown fixture scene');
const labels=Object.fromEntries(cards.map(c=>[c.id,c.label])),targets=Object.fromEntries(cards.filter(c=>c.target).map(c=>[c.id,c.target]));
const ending=campaign.finale.variants[0];
const builders={
 title:()=>P.createTitleStage(),
 bridge:()=>P.createBridgeStage({state:P.interiorPreset('damage'),labels}),
 navigation:()=>P.createNavigationStage({sector:nav,routeCards:targets,labels}),
 jump:()=>P.createJumpStage({sector:nav,to:routes.find(e=>e.available).to}),
 encounter:()=>P.createEncounterStage({stage:'bridge',title:'[Encounter title]',text:'[Current narrative text]',cast:crew,choiceTargets:targets,labels}),
 dock:()=>P.createDockStage({cards:targets,labels,hireCandidate:{id:'sana',status:'ok'}}),
 combat:()=>P.createCombatPlanningStage({enemy:{id:'raider',archetype:'raider'},health:P.combatPreset().initial,playerSystems:['engines','reactor'],enemySystems:['weapons'],intent:{targetSystem:'reactor',text:'[Enemy intent: reactor]'},cards:targets,labels}),
 resolution:()=>P.createCombatResolutionStage({replay:P.combatPreset()}),
 crew:()=>P.createCrewStage({crew,cards:targets,labels}),
 debrief:()=>P.createEndingStage({endingId:ending.endingId,variantId:ending.id,title:ending.title,text:ending.text,cost:ending.cost,future:ending.future})
};
const descriptor=builders[scene](),focused=state==='park'?null:cards.find(c=>!c.disabled)?.id??null;
document.querySelector('h1').textContent=scene==='debrief'?ending.title:'['+scene[0].toUpperCase()+scene.slice(1)+']';
document.querySelector('#context p').textContent=scene==='combat'?'[Enemy intent: reactor]':'[Presentation fixture — not live game text]';
const status=document.querySelector('#status');status.textContent=state==='park'?'Parked':state==='brake'?'Paused':'';status.hidden=!status.textContent;
const row=document.querySelector('#cards');row.style.setProperty('--count',cards.length);
for(const [i,c] of cards.entries()){const el=document.createElement('div');el.className='card'+(c.disabled?' disabled':'')+(c.id===focused?' focus'+(state==='brake'?' brake':''):'');const strong=document.createElement('strong');strong.textContent=(c.id===focused?'▶ ':'')+(i+1)+'. '+c.label;const small=document.createElement('small');small.textContent=c.disabled?'[Unavailable reason]':'[Summary]';el.append(strong,small);row.append(el);}
document.querySelector('#detail').textContent=focused?'[Focused action description]':'[No selected action]';
const leader=document.querySelector('#focus-leader'),line=leader.querySelector('line');
function placeFocus(f){
 chip.hidden=!f?.position;
 leader.toggleAttribute('hidden',!f?.position);
 if(!f?.position)return;
 chip.textContent=f.label;
 const w=zone.clientWidth,h=zone.clientHeight,px=f.position.x*w,py=f.position.y*h;
 // Use an empty edge band, not the mesh center. The leader preserves the connection.
 const x=Math.max(8,Math.min(w-chip.offsetWidth-8,px-chip.offsetWidth/2));
 const y=py<h*.5?Math.max(0,h-chip.offsetHeight-6):6;
 chip.style.left=x+'px';chip.style.top=y+'px';
 leader.setAttribute('viewBox','0 0 '+w+' '+h);
 line.setAttribute('x1',String(px));line.setAttribute('y1',String(py));
 line.setAttribute('x2',String(x+chip.offsetWidth/2));line.setAttribute('y2',String(y>py?y:y+chip.offsetHeight));
}
const stage=P.createStage(zone.querySelector('canvas'),null,{reducedMotion:true,highContrast:hc,safeArea:{left:.08,right:.92,top:.17,bottom:.83},onFocus:placeFocus});
stage.setBreakpoint(bp);stage.resize(Math.max(1,zone.clientWidth),Math.max(1,zone.clientHeight));stage.setScene(descriptor);stage.setFocus(focused);
if(bp==='narrow')row.querySelector('.focus')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
window.review={backend:stage.backend,scene,focused,exportPNG:async()=>{const b=await stage.renderStatic();return await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(b);});}};
