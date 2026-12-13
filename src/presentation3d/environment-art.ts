import type {CinematicDescriptor,SetKind} from '../engine/cinematic';
type Point=[number,number];
/** Independent, seeded 2D set painting. Coordinates are normalized to a 1600x900 film frame.
 * No actors, invented evidence, or gameplay state changes. */
const themes:Record<SetKind,[string,string,string,string]> = {
 departure:['#111d30','#39536c','#89bdde','#182c40'],
 courier:['#1c1721','#4a3439','#db8771','#25232d'],
 market:['#211c18','#63503a','#d4ab70','#312c27'],
 clinic:['#15282d','#435e60','#b8ded3','#263b3d'],
 maintenance:['#201c21','#514447','#e4ad68','#30282a'],
 registry:['#192329','#405660','#a5c4c9','#26343c'],
 mine:['#241d1a','#71513b','#e5b477','#382b24'],
 crossing:['#101b2b','#314d63','#8ac6e4','#1c2c3b'],
 archive:['#272019','#6d5540','#d1ae78','#392d25'],
 buoy:['#0c1729','#273c57','#84c2dd','#17253a'],
 controller:['#14212b','#3e5966','#8ad4d2','#22343e'],
 bridge:['#15232e','#435865','#aac7d8','#263641'],
};
export function paintEnvironment(ctx:CanvasRenderingContext2D,d:CinematicDescriptor,w:number,h:number){
 const [dark,mid,light,metal]=themes[d.art.set];
 let n=(d.seed>>>0)||1;
 const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 ctx.save();ctx.scale(w/1600,h/900);
 const rect=(x:number,y:number,a:number,b:number,c:string)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b);};
 const poly=(p:Point[],c:string|CanvasGradient)=>{ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=c;ctx.fill();};
 const line=(p:Point[],c:string,width=2)=>{ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();};
 const gradient=(x:number,y:number,x2:number,y2:number,a:string,b:string)=>{const g=ctx.createLinearGradient(x,y,x2,y2);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
 const glow=(x:number,y:number,r:number,c:string)=>{const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);};
 const panel=(x:number,y:number,a:number,b:number)=>{rect(x,y,a,b,'#0b121a');rect(x+3,y+3,a-6,b-6,metal);line([[x+4,y+b-4],[x+4,y+4],[x+a-4,y+4]],mid);};
 const stars=()=>{rect(0,0,1600,900, '#060c17');glow(1000,280,720,mid+'70');for(let i=0;i<460;i++){const x=rand()*1600,y=rand()*900,r=rand();rect(x,y,r>.98?2.5:1,r>.98?2.5:1,r>.8?'#b6c6d8':'#566578');}};
 const planet=(x:number,y:number,r:number)=>{
  glow(x,y,r*1.14,light+'35');
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
  const g=ctx.createRadialGradient(x-r*.43,y-r*.5,r*.02,x,y,r*1.12);
  g.addColorStop(0,light);g.addColorStop(.55,mid);g.addColorStop(1,dark);
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  // Fine irregular atmospheric flows, curved around the sphere rather than straight stripes.
  for(let i=0;i<140;i++){
   const yy=y-r+i*r*2/140,phase=rand()*6.28;
   ctx.globalAlpha=.025+rand()*.1;ctx.beginPath();
   for(let j=0;j<=48;j++){const xx=x-r+j*r/24,dy=Math.sin(j*.15+phase)*r*.012+Math.sin(j*.39+phase)*r*.006;j?ctx.lineTo(xx,yy+dy):ctx.moveTo(xx,yy+dy);}
   ctx.strokeStyle=i%2?light:dark;ctx.lineWidth=1+rand()*r*.017;ctx.stroke();
  }
  ctx.globalAlpha=1;
  const shadow=ctx.createLinearGradient(x-r*.7,y-r*.8,x+r*.8,y+r*.8);
  shadow.addColorStop(0,'transparent');shadow.addColorStop(.45,'transparent');shadow.addColorStop(1,'#020611ee');
  ctx.fillStyle=shadow;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  ctx.beginPath();ctx.arc(x,y,r,Math.PI*.85,Math.PI*1.67);ctx.strokeStyle=light+'85';ctx.lineWidth=3;ctx.stroke();
 };
 // Exterior construction language: tapered machinery, segmented skin, trusses and practical lamps.
 const hull=(x:number,y:number,a:number,b:number)=>{
  poly([[x,y+b*.22],[x+a*.12,y],[x+a*.85,y],[x+a,y+b*.27],[x+a,y+b*.73],[x+a*.85,y+b],[x+a*.12,y+b],[x,y+b*.78]],gradient(x,y,x,y+b,mid,dark));
  poly([[x,y+b*.22],[x+a*.12,y],[x+a*.85,y],[x+a,y+b*.27],[x+a*.84,y+b*.35],[x+a*.14,y+b*.35]],gradient(x,y,x,y+b*.4,light+'aa',metal));
  for(let j=1;j<10;j++){const xx=x+a*j/10;line([[xx,y+b*.36],[xx,y+b*.88]],dark,2);rect(xx-7,y+b*.47,13,b*.13,j%3?metal:light);}
  line([[x+a*.14,y+b*.36],[x+a*.85,y+b*.36]],light,2);
  for(let j=0;j<12;j++)rect(x+a*.18+j*a*.055,y+b*.78,a*.027,3,j%4?'#080d17':light);
 };
 const truss=(x:number,y:number,a:number,b:number)=>{
  rect(x,y,a,b,dark);line([[x,y],[x+a,y]],mid,7);line([[x,y+b],[x+a,y+b]],mid,7);
  for(let j=0;j<8;j++){const xx=x+j*a/8;line([[xx,y],[xx+a/8,y+b],[xx+a/8,y]],metal,7);line([[xx,y],[xx,y+b]],light+'70',2);}
 };
 const windowFrame=()=>{poly([[0,0],[1600,0],[1600,110],[1370,155],[230,155],[0,110]],metal);poly([[0,0],[220,155],[170,630],[0,840]],dark);poly([[1600,0],[1380,155],[1430,630],[1600,840]],dark);line([[220,155],[170,630],[1430,630],[1380,155],[220,155]],mid,18);poly([[0,760],[170,630],[1430,630],[1600,760],[1600,900],[0,900]],gradient(0,630,0,900,metal,dark));};
 const room=()=>{
  rect(0,0,1600,900,dark);
  poly([[0,0],[1600,0],[1070,205],[530,205]],gradient(0,0,0,205,dark,mid));
  poly([[0,0],[530,205],[530,620],[0,900]],gradient(0,0,530,0,dark,metal));
  poly([[1600,0],[1070,205],[1070,620],[1600,900]],gradient(1600,0,1070,0,dark,metal));
  rect(530,205,540,415,mid);
  poly([[0,900],[530,620],[1070,620],[1600,900]],gradient(0,620,0,900,mid,dark));
  for(let i=0;i<7;i++){const x=i*260;line([[800+(x-800)*.33,620],[x,900]],'#101923',3);}
  for(let i=0;i<7;i++){const t=(i/7)**1.8;line([[530*(1-t),620+280*t],[1070+530*t,620+280*t]],dark,3);}
  for(let i=0;i<4;i++){const t=i/4,xx=530*t,yy=205*t;line([[xx,yy],[xx,900-280*t]],mid,12*(1-t)+3);line([[1600-xx,yy],[1600-xx,900-280*t]],mid,12*(1-t)+3);}
  for(let i=0;i<5;i++){const t=i/5;line([[250+400*t,30+175*t],[1350-400*t,30+175*t]],metal,22*(1-t)+4);line([[400+260*t,38+175*t],[1200-260*t,38+175*t]],light,4);}
  glow(800,260,420,light+'30');
  // Grazing light and foreground structural ribs establish depth.
  for(const side of [0,1]){const x=side?1600:0,k=side?-1:1;poly([[x,0],[x+k*110,0],[x+k*180,900],[x,900]],dark);line([[x+k*110,0],[x+k*180,900]],mid,7);}
  poly([[680,210],[920,210],[1280,900],[320,900]],gradient(0,210,0,900,light+'19','transparent'));
 };
 const console=(x:number,y:number,a:number,b:number)=>{poly([[x,y],[x+a,y],[x+a+40,y+b],[x-40,y+b]],dark);panel(x+12,y+12,a-24,b*.52);for(let i=0;i<10;i++)rect(x+25+i*(a-50)/10,y+b*.74,8,4,i%3?mid:light);};
 const shelf=(x:number,y:number,a:number,b:number,books:boolean)=>{panel(x,y,a,b);for(let k=0;k<4;k++){const yy=y+10+k*(b-20)/4;rect(x+9,yy,a-18,(b-20)/4-7,dark);for(let j=0;j<8;j++){const xx=x+14+j*(a-28)/8;rect(xx,yy+8,(a-35)/8-2,(b-20)/4-19,books?(j%3===0?light:mid):metal);}rect(x+8,yy+(b-20)/4-6,a-16,4,mid);}};
 switch(d.art.set){
 case 'departure': {
  // Exterior establishing view of the orbital berth. No invented crew or event outcome.
  stars();planet(1170,540,575);
  ctx.save();ctx.translate(180,340);ctx.rotate(-.14);
  truss(-140,50,1100,94);
  hull(-70,-95,450,170);hull(465,30,440,138);
  for(const x of [150,615]){
   truss(x,-220,58,270);
   for(const side of [-1,1]){const xx=x+side*92-72;rect(xx,-245,144,164,'#111e35');for(let i=0;i<7;i++){line([[xx+i*24,-245],[xx+i*24,-81]],mid,2);line([[xx,-245+i*27],[xx+144,-245+i*27]],mid,2);}line([[xx,-245],[xx+144,-245]],light,3);}
  }
  // Visible docking collar, concentric rims and approach markings.
  ctx.translate(370,98);
  for(const [rx,ry,c,lw] of [[110,150,dark,28],[99,139,mid,14],[87,128,light,3]] as [number,number,string,number][]){
   ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.stroke();
  }
  for(let i=0;i<12;i++){const a=i*Math.PI/6,xx=Math.cos(a)*103,yy=Math.sin(a)*142;rect(xx-5,yy-5,10,10,i%3?'#e4bb76':light);glow(xx,yy,24,'#b5d8ff40');}
  ctx.restore();break;
 }
 case 'courier': {
  stars();planet(1510,790,410);
  ctx.save();ctx.translate(325,325);ctx.rotate(-.13);
  hull(0,0,870,220);hull(125,-72,440,95);hull(85,202,360,62);
  for(let i=0;i<3;i++){const yy=25+i*64;rect(-55,yy,90,44,dark);rect(-50,yy+7,16,29,mid);}
  // The distress beacon is visible; no claim that rescue has succeeded.
  rect(727,76,28,15,'#ff977b');glow(740,83,110,'#e65e4766');
  for(let j=0;j<7;j++)line([[600+j*17,130],[618+j*17,165]],'#10141c',4);
  ctx.restore();break;
 }
 case 'crossing':
 case 'buoy':
  stars();windowFrame();
  if(d.art.set==='buoy'){line([[800,230],[800,570]],mid,22);poly([[660,265],[940,265],[880,350],[720,350]],metal);line([[670,265],[930,265]],light,6);glow(800,235,90,light+'55');}
  if(d.combat){poly([[910,310],[1100,390],[910,438],[950,390]],mid);line([[950,390],[1070,390]],light,5);}
  break;
 case 'mine':
  stars();planet(420,710,530);
  poly([[0,550],[160,480],[380,560],[600,420],[780,530],[1020,440],[1300,530],[1600,390],[1600,900],[0,900]],metal);
  for(let i=0;i<8;i++){const x=150+i*170,y=590+(i%3)*24;rect(x,y,120,100,dark);poly([[x-10,y],[x+60,y-35],[x+130,y]],mid);rect(x+18,y+22,36,12,light);glow(x+36,y+28,70,light+'40');}
  break;
 case 'archive':
 case 'registry':
  room();shelf(65,150,340,490,true);shelf(1195,150,340,490,true);shelf(570,235,460,300,true);console(550,540,500,190);break;
 case 'clinic':
  room();panel(580,250,440,250);rect(620,295,360,140,'#12252d');line([[640,366],[715,366],[740,320],[760,408],[790,366],[960,366]],light,3);
  poly([[300,530],[660,490],[850,680],[260,720]],mid);poly([[260,720],[850,680],[850,750],[260,790]],metal);console(1100,460,240,200);break;
 case 'maintenance':
  room();for(let i=0;i<5;i++){const x=85+i*62;line([[x,120],[x,550],[x+90,665]],i%2?mid:metal,20);}
  panel(630,240,340,360);line([[800,260],[800,590]],dark,5);line([[80,730],[600,560]],light,10);line([[1520,730],[1000,560]],light,10);break;
 case 'market':
  room();shelf(80,180,350,440,false);shelf(1170,180,350,440,false);console(580,440,440,240);for(let i=0;i<6;i++)rect(630+i*55,455,40,70,mid);break;
 case 'controller':
  room();for(let i=0;i<3;i++){const x=545+i*173;panel(x,250,160,300);const c=i<d.links?light:'#a77c46';rect(x+16,280,128,14,c);glow(x+80,287,68,c+'60');for(let j=0;j<5;j++)rect(x+22,340+j*30,116,5,mid);}console(580,570,440,160);break;
 case 'bridge': {
  stars();windowFrame();console(210,560,440,220);console(950,560,440,220);
  // Symbolic, committed outcome only; no invented ships or completed rescue.
  const ending=d.sceneId.startsWith('return.')?d.sceneId.slice(7):'';
  const outcomes:Record<string,[string,string,number]>={
   restore_independent:['#83ddce','INDEPENDENT OVERSIGHT',1],
   restore_limited:['#e6bc76','LIMITED RESTORATION',1],
   isolate_cooperative:['#93c7dc','COOPERATIVE ISOLATION',0],
   isolate_solitary:['#b7a3c3','LOCAL ISOLATION',0],
   disable:['#d18b80','INDEX DISABLED',0],
  };
  const outcome=outcomes[ending];
  if(outcome&&d.resolution){
   const [color,label,links]=outcome;
   // A symbolic bridge display, not a claim about the physical gateway view.
   panel(540,190,520,218);rect(554,204,492,190,'#09151e');
   glow(800,295,210,color+'35');
   for(let i=0;i<3;i++){const x=650+i*150;ctx.beginPath();ctx.arc(x,270,30,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.stroke();if(i<Math.min(links,d.links)){ctx.fillStyle=color;ctx.fill();}else line([[x-13,270],[x+13,270]],color,4);}
   if(ending==='disable')line([[630,239],[970,300]],color,5);
   if(ending==='restore_independent'||ending==='isolate_cooperative'){line([[650,310],[800,335],[950,310]],color,3);}
   ctx.save();ctx.textAlign='center';ctx.fillStyle=color;ctx.font='600 20px sans-serif';ctx.fillText(label,800,375);ctx.restore();
  }
  break;
 }
 }
 // Insert shots: a physical object fills the frame instead of a row of faces.
 if(d.art.shot==='detail'){
  const motif=d.art.motif;
  ctx.fillStyle='#071019b8';ctx.fillRect(0,0,1600,900);
  poly([[150,790],[400,310],[1200,310],[1450,790],[1450,900],[150,900]],gradient(0,310,0,900,mid,dark));
  const paper=/letter|manifest|book|ledger|instructions|contract|records/.test(motif);
  if(paper){
   ctx.save();ctx.translate(800,530);ctx.rotate(-.09);
   rect(-265,-192,550,380,'#080a10');
   poly([[-280,-205],[240,-205],[280,-165],[280,175],[-280,175]],gradient(0,-205,0,175,'#e9dbc0','#a79576'));
   poly([[240,-205],[240,-165],[280,-165]],'#9b8869');
   for(let i=0;i<10;i++)line([[-218,-130+i*26],[180-(i%3)*45,-130+i*26]],'#655e50',i===0?5:3);
   // Abstract marks only: no invented names, count, signature or evidence.
   ctx.restore();
  }else if(/assembly|mount|hardware/.test(motif)){
   panel(440,310,720,300);
   for(let i=0;i<6;i++){const x=485+i*110;rect(x,360,90,200,dark);for(let j=0;j<8;j++)line([[x+8,375+j*21],[x+82,375+j*21]],mid,4);}
   line([[480,335],[1120,335]],light,7);
  }else{
   panel(420,285,760,370);rect(450,315,700,225,'#07151e');
   const isController=d.art.set==='controller';
   if(isController){
    for(let i=0;i<3;i++){const x=570+i*230;const c=d.indexDisabled?'#9b7774':i<d.links?light:'#8c826f';rect(x-70,380,140,65,c);glow(x,410,100,c+'38');}
   }else{
    for(let i=0;i<6;i++)line([[490,345+i*29],[730+(i%3)*100,345+i*29]],mid,4);
   }
   for(let i=0;i<5;i++)rect(475+i*140,575,100,34,i===4&&motif.includes('stop')?'#ab7969':metal);
  }
  glow(800,350,520,light+'25');
 }
 // Shot-dependent optical emphasis, without cropping away the story props.
 const focal=d.art.shot==='detail'?[800,345,360]:d.art.shot==='portrait'?[800,420,480]:[850,300,650];
 glow(focal[0],focal[1],focal[2],light+'18');
 // Fine film texture, edge falloff. All local, deterministic and nonanimated.
 ctx.globalAlpha=.055;for(let i=0;i<6500;i++){rect(rand()*1600,rand()*900,1+rand()*2,1,rand()>.5?'#ffffff':'#000000');}ctx.globalAlpha=1;
 const edge=ctx.createRadialGradient(800,420,280,800,420,940);edge.addColorStop(0,'transparent');edge.addColorStop(1,'#03070eb0');ctx.fillStyle=edge;ctx.fillRect(0,0,1600,900);
 ctx.restore();
}
