from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import math, random, json, zipfile, hashlib, shutil
ROOT=Path(__file__).resolve().parents[2]; FX=ROOT/'public/assets/fx'; SRC=ROOT/'art-source/ART06'; FX.mkdir(parents=True,exist_ok=True); SRC.mkdir(parents=True,exist_ok=True)
N=8; S=64
# Deliberately quantized, integer-coordinate artwork, no filters or external resources.
TEAL=['#164857','#217f8c','#40c4ca','#a8f5ef','#edfdf2']; AMBER=['#632d24','#b74729','#e98037','#ffbd59','#fff1b4']; STEEL=['#293745','#51606a','#8b9a9e','#d4d6c9']
def frame():
 im=Image.new('RGBA',(S,S)); return im,ImageDraw.Draw(im)
def line(d,a,b,c,w=1): d.line([tuple(map(round,a)),tuple(map(round,b))],fill=c,width=w)
def dot(d,x,y,r,c):
 x,y,r=round(x),round(y),max(0,round(r)); d.rectangle((x-r,y-r,x+r,y+r),fill=c)
def poly(d,pts,c): d.polygon([(round(x),round(y)) for x,y in pts],fill=c)
def particle(d,x,y,dx,dy,t,c,w=1): line(d,(x+dx*t,y+dy*t),(x+dx*t-dx*.12,y+dy*t-dy*.12),c,w)
def ring(d,cx,cy,rx,ry,c,w=1,start=0,end=360):
 pts=[(cx+rx*math.cos(math.radians(a)),cy+ry*math.sin(math.radians(a))) for a in range(start,end+1,10)]
 if len(pts)>1: d.line([(round(x),round(y)) for x,y in pts],fill=c,width=w)
def pulse_laser(d,i):
 # local projectile, travels externally along path; art remains centrally anchored.
 l=[14,22,29,34,34,29,22,14][i]; x=32-l//2; y=32
 poly(d,[(x-6,y),(x+3,y-4),(x+l,y-4),(x+l+5,y),(x+l,y+4),(x+3,y+4)],TEAL[0]);
 line(d,(x,y),(x+l+3,y),TEAL[2],5); line(d,(x+4,y),(x+l+3,y),TEAL[3],3); line(d,(x+8,y),(x+l+3,y),TEAL[4]);
 for k in range(4): dot(d,x-3-k*3,y+(k%2*2-1)*(2+i%3),0,TEAL[1+k%2])
def missile(d,i):
 x=36; y=32; length=12+((i*7)%9)
 poly(d,[(x-7,y-4),(x-7-length,y),(x-7,y+4)],AMBER[0]); poly(d,[(x-7,y-2),(x-7-length*.75,y),(x-7,y+2)],AMBER[2]); line(d,(x-8,y),(x-8-length*.45,y),AMBER[4],2)
 poly(d,[(x-8,y-3),(x+7,y-3),(x+12,y),(x+7,y+3),(x-8,y+3)],STEEL[2]); line(d,(x-7,y-2),(x+7,y-2),STEEL[3]); line(d,(x-6,y+2),(x+7,y+2),STEEL[0]);
 poly(d,[(x-8,y-3),(x-12,y-7),(x-3,y-3)],STEEL[1]); poly(d,[(x-8,y+3),(x-12,y+7),(x-3,y+3)],STEEL[1]); line(d,(x+4,y-2),(x+4,y+2),AMBER[2],2)
 for k in range(3): dot(d,7+k*4,28+(k*5+i)%9,1 if k==2 else 0,STEEL[1])
def shield_hit(d,i):
 t=i/7; r=10+17*t; col=TEAL[3 if i<3 else 2 if i<6 else 1]; ring(d,32,32,r,r*.82,col,2 if i<5 else 1,0,360)
 if i<5: ring(d,32,32,r-3,(r-3)*.82,TEAL[1],1,0,360)
 # staggered shield cells, fractured light around struck side
 for j in range(5):
  a=math.radians(145+j*18); x=32+r*math.cos(a); y=32+r*.82*math.sin(a); rr=3+int(i/3)
  pts=[(x+rr*math.cos(math.radians(k*60)),y+rr*math.sin(math.radians(k*60))) for k in range(7)]
  d.line([(round(a),round(b)) for a,b in pts],fill=col,width=1)
 if i<4: dot(d,32-r,32,max(1,3-i),TEAL[4]);
 for j in range(7):
  a=math.pi*(.7+j*.1); particle(d,32,32,math.cos(a)*29,math.sin(a)*26,t,TEAL[1 if i>5 else 3])
def impact(d,i):
 t=i/7; rng=random.Random(72)
 for j in range(13):
  a=rng.uniform(0,6.28); v=rng.uniform(11,29); particle(d,32,32,math.cos(a)*v,math.sin(a)*v,t,AMBER[3 if i<4 else 1],2 if i<3 else 1)
 if i<5:
  r=[4,9,11,8,4][i]; poly(d,[(32,32-r*1.5),(35,29),(32+r*1.5,32),(35,35),(32,32+r*1.5),(29,35),(32-r*1.5,32),(29,29)],AMBER[2]); dot(d,32,32,max(1,r//3),AMBER[4])
def explosion(d,i):
 rng=random.Random(820); t=i/7
 for j in range(14):
  a=rng.uniform(0,6.28); v=rng.uniform(8,26); x=32+math.cos(a)*v*t; y=32+math.sin(a)*v*t; r=max(1,round((3+rng.random()*5)*(1-t*.7)))
  d.ellipse((round(x-r),round(y-r),round(x+r),round(y+r)),fill=AMBER[0] if i<5 else STEEL[0]);
  if i<5: d.ellipse((round(x-r*.55),round(y-r*.55),round(x+r*.55),round(y+r*.55)),fill=AMBER[2 if i>2 else 3]);
 if i<5:
  r=[3,8,13,15,9][i]; pts=[]
  for j in range(20):
   a=j*math.pi/10; v=r*(.65 if j%2 else 1.15); pts.append((32+math.cos(a)*v,32+math.sin(a)*v))
  poly(d,pts,AMBER[2]); d.ellipse((32-r//2,32-r//2,32+r//2,32+r//2),fill=AMBER[3]); dot(d,32,32,max(1,r//4),AMBER[4])
 for j in range(10):
  a=rng.random()*6.28; v=rng.uniform(12,28); particle(d,32,32,math.cos(a)*v,math.sin(a)*v,t,AMBER[2 if i<5 else 1])
def hull_breach(d,i):
 poly(d,[(22,22),(30,17),(38,21),(45,28),(42,36),(35,44),(25,41),(18,33)],STEEL[0]); poly(d,[(25,25),(30,22),(37,25),(39,30),(35,38),(28,37),(23,32)],'#090e16');
 for a,b in [((22,22),(15,17)),((38,21),(44,15)),((45,28),(52,25)),((42,36),(51,44)),((25,41),(21,48)),((18,33),(11,35))]: line(d,a,b,STEEL[2],2)
 rng=random.Random(14)
 for j in range(10):
  a=rng.uniform(0,6.28); off=((i*4+j*5)%23)+5; x=32+math.cos(a)*off; y=32+math.sin(a)*off; line(d,(x,y),(x+math.cos(a)*4,y+math.sin(a)*4),TEAL[2 if j%3==0 else 1],1)
def engine_burn(d,i):
 # origin at right side; trail points left (ship bow right).
 l=[24,29,32,28,35,30,26,31][i];
 poly(d,[(49,24),(37,23),(49-l,26),(49-l-7,32),(49-l,38),(37,41),(49,40)],TEAL[0]);
 poly(d,[(49,27),(37,27),(49-l,32),(37,37),(49,37)],TEAL[1]); poly(d,[(49,29),(41,29),(49-l*.7,32),(41,35),(49,35)],TEAL[2]); poly(d,[(49,30),(38,32),(49,34)],TEAL[4]);
 for k in range(6): dot(d,7+(i*3+k*9)%35,26+(k*7)%13,0,TEAL[1+k%2])
def repair(d,i):
 # Four stationary brackets and moving green/teal sparks; no dependency on color alone.
 col=TEAL[2]; r=19
 for sx in [-1,1]:
  for sy in [-1,1]:
   x=32+sx*r;y=32+sy*r; line(d,(x,y),(x-sx*8,y),col,2);line(d,(x,y),(x,y-sy*8),col,2)
 d.rectangle((29,22,35,42),fill=TEAL[0]);d.rectangle((22,29,42,35),fill=TEAL[0]);d.rectangle((30,23,34,41),fill=TEAL[3]);d.rectangle((23,30,41,34),fill=TEAL[3]);
 for j in range(4):
  a=i*math.pi/4+j*math.pi/2; x=32+23*math.cos(a); y=32+23*math.sin(a); line(d,(x-2,y),(x+2,y),TEAL[4]);line(d,(x,y-2),(x,y+2),TEAL[4]);
def fire(d,i):
 rng=random.Random(55+i); 
 for j in range(5):
  x=15+j*8; h=rng.randint(13,31); poly(d,[(x-7,48),(x-7,38),(x-4,33),(x-1,48-h),(x+5,35),(x+8,48)],AMBER[0]);poly(d,[(x-5,48),(x-4,39),(x,48-h*.73),(x+4,39),(x+6,48)],AMBER[2]);poly(d,[(x-2,48),(x,48-h*.38),(x+3,48)],AMBER[3]);
 for j in range(5): dot(d,17+(j*7+i)%31,8+(j*11-i*3)%25,0,AMBER[2])
 d.rectangle((10,48,54,49),fill=AMBER[1]);
items=[('pulse_laser',pulse_laser,65,False,3,'Pulse laser projectile; renderer moves the sprite from source to target.'),('missile',missile,75,True,3,'Missile projectile, nose right; use only when supported by the combat event.'),('shield_hit',shield_hit,70,False,3,'Shield impact at target.'),('impact',impact,65,False,2,'Hull impact at target.'),('explosion',explosion,90,False,3,'Ship destruction or major impact.'),('hull_breach',hull_breach,125,True,2,'Persistent room breach marker.'),('engine_burn',engine_burn,85,True,3,'Engine exhaust, left-facing trail; anchor at exhaust port.'),('repair',repair,100,False,2,'Damage control or system repair feedback.'),('fire',fire,110,True,3,'Persistent fire marker for affected room.')]
manifest={'pack':'ART06','version':1,'frameLayout':'horizontal row, 0-based frames','coordinateSpace':'pixels; anchor is frame-local','assets':[]}; allframes={}
for name,fn,ms,loop,static,desc in items:
 frames=[]; sheet=Image.new('RGBA',(S*N,S));
 for i in range(N):
  im,d=frame();fn(d,i);frames.append(im);sheet.paste(im,(i*S,0));
 sheet.save(FX/f'{name}.png'); frames[static].save(FX/f'{name}_static.png');allframes[name]=frames
 manifest['assets'].append({'id':name,'path':f'assets/fx/{name}.png','staticPath':f'assets/fx/{name}_static.png','width':S*N,'height':S,'frameWidth':S,'frameHeight':S,'frameCount':N,'frameDurationMs':ms,'loop':loop,'anchor':{'x':49 if name=='engine_burn' else 32,'y':32},'staticFrame':static,'transparent':True,'description':desc,'frames':[{'x':i*S,'y':0,'width':S,'height':S} for i in range(N)]})
(FX/'art06-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
# Preview at 2x, representative frames from every effect.
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',14); bold=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',22)
W=900; H=650; preview=Image.new('RGB',(W,H),'#101820'); d=ImageDraw.Draw(preview);d.text((22,18),'DEAD SIGNAL // ART06',font=bold,fill='#e2e6dc');d.text((22,48),'COMBAT EFFECTS / REPRESENTATIVE FRAMES',font=font,fill='#93a6aa')
for j,(name,*_) in enumerate(items):
 x=20+(j%3)*290;y=82+(j//3)*186;d.rectangle((x,y,x+270,y+168),fill='#17222c',outline='#3b4a54');
 for k,i in enumerate([1,3,5]):
  im=allframes[name][i];preview.paste(im.resize((80,80),Image.Resampling.NEAREST),(x+8+k*87,y+31),im.resize((80,80),Image.Resampling.NEAREST))
 d.text((x+12,y+140),name.upper().replace('_',' '),font=font,fill='#d6dfda')
preview.save(SRC/'fx-preview.png')
# Animated contact sheet for visual verification, not runtime art.
frames=[]
for i in range(N):
 im=Image.new('RGB',(540,540),'#101820');d=ImageDraw.Draw(im)
 for j,(name,*_) in enumerate(items):
  x=(j%3)*180;y=(j//3)*180;d.rectangle((x+5,y+5,x+174,y+174),outline='#3b4a54');s=allframes[name][i].resize((128,128),Image.Resampling.NEAREST);im.paste(s,(x+26,y+12),s);d.text((x+12,y+150),name.upper(),font=font,fill='#d6dfda')
 frames.append(im)
frames[0].save(SRC/'fx-preview.gif',save_all=True,append_images=frames[1:],duration=110,loop=0,disposal=2)
readme='''# DEAD SIGNAL — ART06 / Combat effects

Extract the ZIP at repository root. Runtime assets are in `public/assets/fx/`. The batch-specific manifest is `public/assets/fx/art06-manifest.json`; do not replace ART01's root manifest. Each sheet is an RGBA PNG, 512×64, containing eight equal 64×64 frames in a single row. Static counterparts are 64×64 PNGs. All drawings are original procedural pixel art. The editable Pillow generator and previews live in `art-source/ART06/` and are not shipped by Vite.

## Integration
- Map engine events to effects: pulse laser → `pulse_laser`; shield absorption → `shield_hit`; hull damage → `impact`; destruction → `explosion`; damage control → `repair`; jump/engine motion → `engine_burn`; active breach/fire → `hull_breach`/`fire`. Missile is optional for later weapon content, not a new gameplay mechanic. Avoid implying damage from a cosmetic animation.
- Load frames using manifest rectangles; use nearest-neighbour filtering at integer scales. Art is drawn nose-right; mirror/rotate projectile visuals as needed, and position at source/target using frame anchor. Projectile translation is renderer-owned, not part of the sheet. Start impact when the visual reaches the target, but engine resolution and saving happen first.
- One-shots disappear after their last frame. Persistent loops run only while their actual room condition is present, and stop on scene exit. Engine burn is only active while the engine is visually thrusting. Missile repeats during renderer-owned flight. Pulse laser can be held at its static frame during longer flights. Do not stretch or distort a sprite sheet as one image.
- Reduced motion: draw the supplied `_static.png` once, or suppress decorative transient effects entirely. Use stationary condition markers for fire/breach and text labels. No camera shake, screen flashes, repeated full-screen brightness shifts or input lockouts. Effects must never change focus order, interrupt speech, advance scan, or require timed responses. State changes cannot depend on animation callbacks. Provide accessible textual combat outcomes and room conditions; animations are optional feedback only.
- The GIF preview plays every frame at the same demonstration speed; runtime must use the per-effect timing in the manifest. It is not a gameplay asset.

## Validation
All runtime images opened and verified as RGBA PNGs with exact dimensions, non-empty frames, transparent pixels and correct static-frame correspondence. Manifest references checked. No in-game testing performed. No repository files modified.
'''
(SRC/'README.md').write_text(readme)

for a in manifest['assets']:
 sheet=FX/(a['id']+'.png'); static=FX/(a['id']+'_static.png');
 for p,sz in [(sheet,(512,64)),(static,(64,64))]:
  with Image.open(p) as im: assert im.mode=='RGBA' and im.size==sz and im.getchannel('A').getextrema()==(0,255)
  with Image.open(p) as im: im.verify()
 with Image.open(sheet) as im,Image.open(static) as st:
  for i in range(N): assert im.crop((i*S,0,(i+1)*S,S)).getbbox()
  k=a['staticFrame']; assert im.crop((k*S,0,(k+1)*S,S)).tobytes()==st.tobytes()
