import {ITEMS} from '../content/equipment';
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
 // Interior surfaces have bevels, recessed seams and local illumination.
 const cabinet=(x:number,y:number,a:number,b:number)=>{
  poly([[x,y],[x+a,y],[x+a+24,y+18],[x+a+24,y+b],[x+a,y+b+12],[x,y+b+12]],dark);
  poly([[x+a,y],[x+a+24,y+18],[x+a+24,y+b],[x+a,y+b+12]],gradient(x+a,y,x+a+24,y,mid,dark));
  rect(x,y,a,b,metal);line([[x,y+b],[x,y],[x+a,y]],mid,3);
  rect(x+7,y+7,a-14,b-14,dark);
 };
 const console=(x:number,y:number,a:number,b:number)=>{
  poly([[x,y],[x+a,y],[x+a+40,y+b*.65],[x-40,y+b*.65]],gradient(0,y,0,y+b*.65,mid,metal));
  poly([[x-40,y+b*.65],[x+a+40,y+b*.65],[x+a+24,y+b],[x-24,y+b]],gradient(0,y+b*.65,0,y+b,metal,dark));
  const sw=a*.62;
  panel(x+12,y+12,sw,b*.36);rect(x+20,y+20,sw-16,b*.36-16,'#101e29');
  for(let i=0;i<5;i++)line([[x+28,y+27+i*b*.047],[x+sw*(.55+i%3*.1),y+27+i*b*.047]],mid,2);
  for(let i=0;i<6;i++){rect(x+sw+30,y+15+i*b*.065,a*.22,5,i%3?dark:light);}
  for(let i=0;i<10;i++)rect(x+25+i*(a-50)/10,y+b*.48,10,5,i%3?dark:light);
  line([[x-40,y+b*.65],[x+a+40,y+b*.65]],mid,3);
 };
 const shelf=(x:number,y:number,a:number,b:number,books:boolean)=>{
  cabinet(x,y,a,b);
  for(let k=0;k<4;k++){
   const yy=y+12+k*(b-24)/4,h=(b-24)/4-10;
   rect(x+9,yy,a-18,h,dark);glow(x+a*.5,yy+3,a*.37,light+'13');
   let xx=x+14;
   while(xx<x+a-25){
    const bw=Math.min(books?12+rand()*25:35+rand()*30,x+a-15-xx);
    const bh=h*(.55+rand()*.37);
    rect(xx,yy+h-bh,bw-2,bh,books?(rand()>.7?light:mid):metal);
    rect(xx+2,yy+h-bh+5,bw-6,4,dark);
    if(books)line([[xx+2,yy+h-bh+13],[xx+2,yy+h-4]],light+'75',1);
    else for(let t=0;t<3;t++)rect(xx+5,yy+h-bh+14+t*6,bw-12,2,dark);
    xx+=bw+3;
   }
   rect(x+8,yy+h,a-16,5,mid);rect(x+8,yy+h+5,a-16,4,dark);
  }
 };
 const chair=(x:number,y:number,a:number,b:number)=>{
  poly([[x,y],[x+a*.8,y],[x+a,y+b*.53],[x+a*.15,y+b*.53]],gradient(x,y,x+a,y,mid,dark));
  poly([[x+a*.15,y+b*.53],[x+a,y+b*.53],[x+a*.87,y+b*.68],[x,y+b*.68]],metal);
  line([[x+a*.5,y+b*.68],[x+a*.5,y+b*.94],[x+a*.12,y+b]],mid,10);
  line([[x+a*.5,y+b*.94],[x+a*.9,y+b]],mid,10);
 };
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
 case 'buoy': {
  stars();
  // Distant, non-interactive astronomical background, not a claimed destination.
  glow(1120,340,490,mid+'38');
  if(d.art.set==='buoy'){
   ctx.save();ctx.translate(800,350);ctx.rotate(-.19);
   hull(-175,-58,350,116);
   line([[0,-58],[0,-195]],mid,14);
   ctx.beginPath();ctx.ellipse(0,-195,98,28,0,0,Math.PI*2);ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle=light;ctx.lineWidth=3;ctx.stroke();
   line([[0,-195],[0,-245]],light,4);
   for(const side of [-1,1]){
    const x=side*220;truss(Math.min(x,side*160),-17,60,34);
    rect(x-48,-105,96,210,'#10233c');
    for(let i=0;i<6;i++){line([[x-48,-105+i*42],[x+48,-105+i*42]],mid,2);}
    line([[x,-105],[x,105]],mid,2);
   }
   rect(-9,45,18,9,light);glow(0,50,72,light+'55');ctx.restore();
  }else if(d.combat){
   ctx.save();ctx.translate(945,350);ctx.rotate(-.15);hull(-130,-38,310,76);
   poly([[-80,0],[20,-95],[90,-95],[40,0]],metal);
   poly([[-80,0],[20,95],[90,95],[40,0]],dark);ctx.restore();
  }
  windowFrame();console(190,645,330,155);console(1080,645,330,155);
  break;
 }
 case 'mine': {
  stars();
  // Airless terrain, layered silhouettes and industrial surface structures.
  planet(370,380,300);
  const ridge=(base:number,amp:number,c:string|CanvasGradient)=>{
   const p:Point[]=[[0,900],[0,base]];
   for(let x=0;x<=1600;x+=32)p.push([x,base+Math.sin(x*.006)*amp+Math.sin(x*.023)*amp*.24+(rand()-.5)*amp*.34]);
   p.push([1600,900]);poly(p,c);
  };
  ridge(450,92,'#292424');ridge(540,72,gradient(0,440,0,770,mid,dark));ridge(700,35,'#17191e');
  // Settlement modules and connecting pressure tunnels.
  for(let i=0;i<6;i++){
   const x=155+i*230,y=570+(i%3)*33;
   if(i<5){rect(x+158,y+45,80,20,metal);line([[x+158,y+45],[x+238,y+45]],mid,2);}
   hull(x,y,185,106);
   poly([[x+14,y+106],[x+168,y+106],[x+205,y+130],[x-22,y+130]],'#0c1017');
   for(let j=0;j<3;j++){rect(x+35+j*37,y+39,22,12,light);glow(x+46+j*37,y+45,45,light+'40');}
  }
  for(const x of [410,1100]){line([[x,585],[x,415]],mid,9);line([[x-42,585],[x,415],[x+42,585]],metal,6);rect(x-8,408,16,8,light);glow(x,412,55,light+'55');}
  for(let i=0;i<420;i++){const x=rand()*1600,y=765+rand()*135;rect(x,y,1+rand()*7,1+rand()*3,i%3?metal:mid);}
  break;
 }
 case 'archive':
  room();
  // Deep rows of physical records; no readable invented evidence.
  shelf(375,212,165,380,true);shelf(1060,212,165,380,true);
  shelf(48,116,320,625,true);shelf(1220,116,320,625,true);
  shelf(580,228,440,284,true);
  poly([[460,580],[1040,580],[1220,748],[380,748]],gradient(0,580,0,748,mid,metal));
  poly([[380,748],[1220,748],[1220,776],[380,776]],dark);
  rect(580,625,215,87,'#a99a7c');line([[587,635],[787,635]],'#d7c8a3',2);
  glow(800,470,390,light+'22');break;
 case 'registry':
  room();
  // Administrative records terminal, distinct from the offline paper archive.
  for(const x of [95,1195]){cabinet(x,172,300,450);for(let i=0;i<5;i++){rect(x+20,195+i*78,260,64,metal);rect(x+115,215+i*78,70,8,mid);}}
  panel(565,242,470,240);rect(578,255,444,214,'#0d1d25');
  for(let i=0;i<8;i++){line([[604,278+i*21],[765,278+i*21]],mid,4);line([[820,278+i*21],[990,278+i*21]],i%3?mid:light,3);}
  console(480,535,640,205);chair(760,685,140,175);break;
 case 'clinic':
  room();
  // Medical bay: equipment boom, privacy curtain, padded treatment couch.
  for(let i=0;i<12;i++){const x=105+i*24;poly([[x,180],[x+21,180],[x+25,580],[x+3,590]],gradient(x,0,x+24,0,mid,metal));}
  line([[96,175],[405,175]],light,6);
  panel(650,235,360,240);rect(664,249,332,212,'#0b2228');
  for(let i=0;i<8;i++)line([[675,265+i*24],[982,265+i*24]],'#24454c',1);
  line([[680,350],[733,350],[748,315],[768,395],[785,350],[980,350]],light,3);
  line([[1150,160],[1150,320],[1025,320]],mid,18);
  poly([[310,530],[695,484],[930,659],[280,709]],gradient(0,484,0,709,'#aec7c5',mid));
  poly([[280,709],[930,659],[930,700],[280,752]],metal);
  poly([[360,515],[505,500],[580,550],[420,571]],light+'bb');
  line([[350,745],[350,850]],mid,18);line([[810,710],[810,815]],mid,18);
  console(1150,475,235,190);break;
 case 'maintenance':
  room();
  // Service corridor: deep bulkhead, conduit runs, floor grating and handrails.
  for(const side of [0,1]){
   for(let i=0;i<5;i++){const x=side?1515-i*62:85+i*62,k=side?-1:1;line([[x,65],[x,510],[x+k*90,650]],dark,27);line([[x,65],[x,510],[x+k*90,650]],i%2?mid:metal,17);for(let j=0;j<5;j++)rect(x-12,120+j*73,24,10,mid);}
  }
  cabinet(595,208,410,404);rect(625,235,350,363,metal);line([[800,235],[800,598]],dark,8);
  poly([[637,251],[786,251],[786,580],[637,580]],gradient(637,0,786,0,mid,metal));
  for(let i=0;i<8;i++)line([[646,260+i*40],[766,260+i*40]],dark,2);
  for(let i=0;i<8;i++){const t=i/8,y=640+t*t*250;line([[520-250*t,y],[1080+250*t,y]],dark,5);}
  for(const side of [0,1]){const x=side?1510:90,z=side?1000:600;line([[x,700],[z,550]],dark,18);line([[x,695],[z,545]],light,8);line([[x,750],[x,695]],mid,9);line([[z,608],[z,545]],mid,8);}
  break;
 case 'market':
  room();shelf(54,140,365,545,false);shelf(1180,140,365,545,false);
  // Workbench with modular spare hardware and an articulated service lamp.
  poly([[480,480],[1090,480],[1240,675],[360,675]],gradient(0,480,0,675,mid,metal));
  poly([[360,675],[1240,675],[1210,755],[390,755]],dark);
  for(let i=0;i<4;i++){const x=510+i*140;hull(x,520,105,82);}
  line([[1020,480],[1020,280],[855,225]],mid,14);rect(795,220,120,25,light);glow(850,375,250,light+'35');
  break;
 case 'controller':
  room();
  // Three separate gateway cabinets; indicators reflect the committed state.
  for(let i=0;i<3;i++){
   const x=380+i*290,c=d.indexDisabled?'#9b7774':i<d.links?light:'#a77c46';
   cabinet(x,180,252,410);rect(x+20,204,212,116,'#081720');
   rect(x+38,228,176,12,c);glow(x+126,234,90,c+'55');
   for(let j=0;j<7;j++){rect(x+24,340+j*29,204,19,metal);line([[x+32,349+j*29],[x+213,349+j*29]],mid,2);}
  }
  console(585,600,430,155);break;
 case 'bridge': {
  stars();windowFrame();
  // Recessed bridge stations and practical perimeter lighting.
  for(const side of [0,1]){const x=side?1420:180,k=side?-1:1;poly([[x,165],[x+k*75,200],[x+k*40,605],[x,655]],gradient(x,0,x+k*75,0,dark,metal));line([[x+k*65,205],[x+k*32,595]],mid,5);}
  console(210,560,440,220);console(950,560,440,220);
  chair(440,748,105,125);chair(1060,748,105,125);
  line([[660,805],[940,805]],mid,3);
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
 // Only views aboard Wayfarer receive its condition display. Never paint
 // Wayfarer's fires or breaches onto the courier, settlement or another ship.
 if((d.art.set==='bridge'||d.art.set==='crossing'||d.art.set==='buoy')&&d.art.shot!=='detail'){
  const hullFraction=Math.max(0,Math.min(1,d.ship.hull/Math.max(1,d.ship.hullMax)));
  const label=(t:string,x:number,y:number,size=18,color=light,maxWidth=460)=>{
   ctx.save();ctx.font='600 '+size+'px sans-serif';ctx.textAlign='left';ctx.fillStyle=color;ctx.fillText(t,x,y,maxWidth);ctx.restore();
  };
  // Exterior-condition schematic on a recessed side console: illustrative
  // geometry, not a claim about the exact physical location of hull damage.
  ctx.save();ctx.translate(250,580);
  panel(-82,-88,345,143);rect(-72,-78,325,123,'#0a1822');
  const sections=['bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'] as const;
  for(let i=0;i<8;i++){
   const x=-55+(i%4)*72,y=-58+Math.floor(i/4)*42,id=sections[i];
   const integrity=d.ship.systems[id].integrity;
   const fire=d.ship.fires.includes(id),breach=d.ship.breaches.includes(id);
   rect(x,y,64,34,integrity===3?mid:integrity===0?'#13191f':'#63574c');
   line([[x,y+34],[x,y],[x+64,y]],light+'80',1);
   if(integrity<3)line([[x+7,y+7],[x+25,y+18],[x+18,y+25],[x+53,y+31]],dark,3);
   if(fire){glow(x+32,y+17,22,'#ed783b88');poly([[x+22,y+28],[x+18,y+16],[x+30,y+5],[x+35,y+18],[x+44,y+10],[x+47,y+28]],'#db8a50');}
   if(breach){poly([[x+44,y+5],[x+57,y+13],[x+50,y+25],[x+37,y+18]],'#050b10');line([[x+39,y+3],[x+57,y+13],[x+51,y+26]],'#cab98f',2);}
  }
  ctx.restore();
  // Physical effects are confined to the occupied bridge, not the external
  // location. Damage elsewhere is only shown on the schematic.
  if(d.ship.systems.bridge.integrity<3){
   for(const x of [196,1404]){
    const k=x<800?1:-1;
    line([[x,170],[x+k*22,230],[x+k*8,260],[x+k*37,315]],'#090d13',5);
    line([[x+k*3,172],[x+k*25,230],[x+k*11,260]],mid,2);
   }
  }
  if(d.ship.fires.includes('bridge')){
   glow(205,510,125,'#e8753c70');
   for(let i=0;i<16;i++){
    const x=175+(rand()-.5)*90,y=530-i*12;
    glow(x,y,24+i*4,'#27303b45');
   }
   poly([[170,555],[158,531],[180,501],[192,532],[208,515],[221,555]],'#d78048');
   poly([[184,555],[181,540],[193,524],[202,555]],'#f6c879');
  }
  if(d.ship.breaches.includes('bridge')){
   // Damaged interior wall panel, not a fabricated hole in the viewport.
   poly([[1410,420],[1450,430],[1462,470],[1437,499],[1401,476]],'#080d15');
   line([[1401,476],[1410,420],[1450,430],[1462,470],[1437,499]],mid,4);
  }
  // Equipment silhouettes on the opposite console depict the fitted loadout,
  // not a weapon firing or a utility activation.
  ctx.save();ctx.translate(1120,580);
  panel(-30,-88,335,143);rect(-20,-78,315,123,'#0a1822');
  const weapon=d.ship.weapon;
  const beam=/laser|beam|lance|cutter/.test(weapon);
  const torpedo=weapon==='heavy_torpedo';
  const ion=weapon==='ion_disruptor';
  hull(-4,-52,125,54);
  if(beam){rect(100,-39,55,12,light);rect(148,-43,12,20,mid);}
  else if(torpedo){for(let i=0;i<3;i++)rect(102,-49+i*17,48,12,mid);}
  else if(ion){for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(112+i*15,-25,8,24,0,0,Math.PI*2);ctx.strokeStyle=light;ctx.lineWidth=3;ctx.stroke();}}
  else{rect(103,-41,52,28,metal);line([[105,-35],[155,-35]],light,2);}
  const utility=d.ship.utility;
  if(utility){
   const kind=ITEMS[utility]?.effect.kind;
   cabinet(181,-57,82,61);
   if(kind==='heal'||kind==='repair_integrity'){line([[197,-28],[247,-28]],light,6);line([[222,-48],[222,-8]],light,6);}
   else if(kind==='scan_extended'||kind==='mark'){ctx.beginPath();ctx.arc(222,-27,20,0,Math.PI*2);ctx.strokeStyle=light;ctx.lineWidth=3;ctx.stroke();line([[222,-47],[222,-7]],mid,2);}
   else if(kind==='clear_fire'||kind==='clear_breach'||kind==='oxygen_restore'){rect(198,-46,18,37,mid);rect(227,-46,18,37,mid);line([[207,-46],[207,-55],[236,-55],[236,-46]],light,3);}
   else{for(let i=0;i<4;i++)rect(196,-45+i*10,52,5,i%2?mid:light);}
  }else rect(181,-57,82,61,'#101923');
  // Upgrade slots are drawn only for fitted items.
  d.ship.upgrades.slice(0,6).forEach((id,i)=>{const x=-3+i*47;rect(x,17,39,16,mid);label((ITEMS[id]?.slot??'').slice(0,3).toUpperCase(),x+3,29,11,light,33);});
  ctx.restore();
  // An in-world engineering readout, deliberately separate from the narrative
  // outcome display above it. All labels describe actual fitted state.
  panel(570,610,460,250);rect(581,621,438,228,'#09141e');
  label('WAYFARER · CONDITION',597,648,18);
  rect(597,663,300,12,'#263743');
  const hullColor=hullFraction<.34?'#e38c78':hullFraction<.67?'#dfbb78':light;
  rect(597,663,300*hullFraction,12,hullColor);
  label(d.ship.hull+'/'+d.ship.hullMax,910,675,16,hullColor,94);
  label('SHIELD '+d.ship.shield,597,700,15);
  const name=(id:string|null)=>id?(ITEMS[id]?.name??id):'None';
  label('WEAPON · '+name(d.ship.weapon),597,727,15,light,410);
  label('UTILITY · '+name(d.ship.utility),597,750,15,light,410);
  label('UPGRADES · '+d.ship.upgrades.length,597,773,15);
  const systems=['bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'] as const;
  systems.forEach((id,i)=>{
   const x=597+i*51,sys=d.ship.systems[id],fire=d.ship.fires.includes(id),breach=d.ship.breaches.includes(id);
   const c=fire?'#e38c78':breach?'#dfbb78':sys.integrity<3?'#bdaf83':light;
   rect(x,786,44,32,'#263743');
   for(let j=0;j<3;j++)rect(x+4+j*12,790,9,8,j<sys.integrity?c:'#101820');
   if(fire)label('F',x+4,815,13,c,16);
   if(breach)label('B',x+23,815,13,'#dfbb78',16);
  });
  label('FIRE '+d.ship.fires.length+'   BREACH '+d.ship.breaches.length,597,839,15,d.ship.fires.length||d.ship.breaches.length?'#e4ad80':light,410);
  // Static warning lighting only, no animated flash or fabricated room damage.
  if(d.ship.fires.length||d.ship.breaches.length){glow(215,190,180,'#c8683840');glow(1385,190,180,'#c8683840');}
 }
 // Distinct editorial inserts. Marks and displays are illustrative, never invented evidence.
 if(d.art.shot==='detail'){
  const motif=d.art.motif;
  rect(0,0,1600,900,'#07101999');
  const tabletop=()=>poly([[90,900],[365,320],[1235,320],[1510,900]],gradient(0,320,0,900,mid,dark));
  const sheet=(x:number,y:number,w:number,h:number,angle:number,fold:boolean)=>{
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   rect(-w/2+12,-h/2+16,w,h,'#080a1099');
   ctx.fillStyle=gradient(0,-h/2,0,h/2,'#e9dbc0','#a79576');ctx.fillRect(-w/2,-h/2,w,h);
   if(fold){poly([[w/2-65,-h/2],[w/2,-h/2+65],[w/2-65,-h/2+65]],'#b1a084');}
   for(let i=0;i<8;i++)line([[-w*.36,-h*.28+i*h*.075],[w*(.22+(i%3)*.035),-h*.28+i*h*.075]],'#655e50',i===0?4:2);
   ctx.restore();
  };
  if(/book|ledger|journal/.test(motif)){
   tabletop();ctx.save();ctx.translate(800,535);ctx.rotate(-.06);
   rect(-430,-240,860,480,'#17120f');rect(-412,-225,824,450,'#837259');
   for(const side of [-1,1]){
    const x=side===-1?-400:8;
    ctx.fillStyle=gradient(x,0,x+392,0,'#b0a080','#eadbc0');ctx.fillRect(x,-215,392,425);
    for(let i=0;i<12;i++)line([[x+35,-155+i*28],[x+350,-155+i*28]],'#8b7b62',2);
   }
   line([[0,-218],[0,218]],'#514538',9);ctx.restore();
  }else if(/letter|manifest|instructions|contract|records/.test(motif)){
   tabletop();
   if(/contract|records|instructions/.test(motif))sheet(925,480,480,350,.14,false);
   sheet(710,550,620,430,-.12,/manifest|letter/.test(motif));
  }else if(/assembly|mount|hardware/.test(motif)){
   tabletop();ctx.save();ctx.translate(800,540);ctx.rotate(-.16);
   hull(-390,-125,780,250);
   for(let i=0;i<5;i++){const x=-275+i*115;cabinet(x,-75,85,150);for(let j=0;j<6;j++)line([[x+12,-50+j*19],[x+73,-50+j*19]],mid,4);}
   for(const x of [-340,340]){ctx.beginPath();ctx.arc(x,0,24,0,Math.PI*2);ctx.fillStyle=dark;ctx.fill();ctx.strokeStyle=mid;ctx.lineWidth=5;ctx.stroke();}
   ctx.restore();
  }else if(/stop|shutdown/.test(motif)){
   // Local control, unpressed; do not imply the player has chosen it.
   cabinet(505,240,590,425);rect(530,265,540,375,metal);
   ctx.beginPath();ctx.arc(800,450,118,0,Math.PI*2);ctx.fillStyle='#3d3024';ctx.fill();ctx.strokeStyle='#bca56c';ctx.lineWidth=18;ctx.stroke();
   ctx.beginPath();ctx.arc(800,450,81,0,Math.PI*2);ctx.fillStyle=gradient(0,369,0,531,'#bf7065','#63352f');ctx.fill();
   if(d.art.set==='controller')for(let i=0;i<3;i++){const c=d.indexDisabled?'#9b7774':i<d.links?light:'#8c826f';rect(620+i*150,580,60,12,c);}
  }else{
   cabinet(390,205,820,455);rect(420,235,760,290,'#07151e');
   if(d.art.set==='controller'){
    for(let i=0;i<3;i++){const x=560+i*240,c=d.indexDisabled?'#9b7774':i<d.links?light:'#8c826f';rect(x-65,345,130,75,c);glow(x,380,100,c+'38');}
   }else{
    for(let i=0;i<9;i++){line([[455,270+i*24],[780+(i%3)*90,270+i*24]],mid,3);}
   }
   for(let i=0;i<5;i++)rect(465+i*140,560,100,34,metal);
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
