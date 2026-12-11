from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import numpy as np, random, math, json
ROOT=Path(__file__).resolve().parent
A=ROOT/'assets'; random.seed(2187)
manifest=[]
def save(im, path, note, tiling=False):
    dest=A/path; dest.parent.mkdir(parents=True,exist_ok=True); im.save(dest,optimize=True)
    manifest.append(dict(id=path.removesuffix('.png').replace('/','.'),path=path,width=im.width,height=im.height,transparent=im.mode=='RGBA',tiling=tiling,description=note))
# All ships use bespoke silhouette geometry, 2x hand-authored pixel coordinates.
def ship(name, outline, base, light, dark, accent, wings, engines, panels, cockpit):
    im=Image.new('RGBA',(128,72)); d=ImageDraw.Draw(im)
    def poly(p,c): d.polygon(p,fill=c)
    def line(p,c,w=1):d.line(p,fill=c,width=w)
    # shadow outline and large exterior plating
    poly(outline,'#090e15'); inner=[(round(64+(x-64)*.95),round(36+(y-36)*.91)) for x,y in outline];poly(inner,dark)
    for w in wings:poly(w,base);line(w+[w[0]],dark)
    # central fuselage with stepped geometry
    if name=='wayfarer':
        poly([(12,24),(28,19),(81,19),(108,26),(120,34),(120,38),(108,46),(81,53),(28,53),(12,48)],base)
        poly([(27,23),(79,23),(104,29),(111,34),(111,38),(104,43),(79,49),(27,49)],light)
        poly([(27,30),(80,30),(101,34),(101,38),(80,42),(27,42)],dark)
    else:
        poly([(19,30),(43,23),(76,23),(106,31),(118,36),(106,41),(76,49),(43,49),(19,42)],base)
        poly([(30,31),(48,26),(75,26),(103,32),(112,36),(103,40),(75,46),(48,46),(30,41)],light)
        poly([(30,34),(85,32),(105,36),(85,40),(30,38)],dark)
    for x,y,w,h in panels:
        d.rectangle((x,y,x+w,y+h),fill=dark); d.rectangle((x+1,y+1,x+w-1,y+h-1),fill=base)
        line([(x+1,y+1),(x+w-1,y+1)],light);line([(x+1,y+h-1),(x+w-1,y+h-1)],'#111b23')
        for k in range(x+3,x+w-1,4):d.point((k,y+h-2),fill=light)
    for x,y in engines:
        d.rectangle((x,y-4,x+13,y+4),fill='#101922');d.rectangle((x+2,y-3,x+12,y+3),fill=base);d.rectangle((x+1,y-2,x+3,y+2),fill=accent);d.point((x,y),fill='#effbd9');line([(x+5,y-2),(x+11,y-2)],light)
    poly(cockpit,'#111b23'); cx=sum(x for x,y in cockpit)//len(cockpit);cy=sum(y for x,y in cockpit)//len(cockpit)
    poly([(cx-5,cy-2),(cx+3,cy-2),(cx+6,cy),(cx+3,cy+2),(cx-5,cy+2)],accent);line([(cx-4,cy-1),(cx+2,cy-1)],'#d2f2ed')
    # docking stripes, edge lights and rivets: clip to outline
    for x,y in [(34,19),(34,53),(81,19),(81,53),(53,10),(53,62),(92,25),(92,47)]:
        if im.getpixel((x,y))[3]:d.rectangle((x,y,x+2,y),fill=accent)
    for x,y in [(17,31),(17,41),(45,27),(45,45),(70,27),(70,45),(95,32),(95,40)]:
        if im.getpixel((x,y))[3]:d.point((x,y),fill='#e0b86d')
    save(im.resize((256,144),Image.Resampling.NEAREST),f'ships/{name}.png',f'{name.title()} exterior; bow right; transparent pixel art')
ship('wayfarer',[(5,19),(20,19),(24,9),(50,9),(60,16),(83,16),(108,24),(124,34),(124,38),(108,48),(83,56),(60,56),(50,63),(24,63),(20,53),(5,53),(5,43),(11,43),(11,29),(5,29)],'#687c79','#9ba99b','#34484c','#67c8bd', [[(12,17),(26,11),(51,11),(60,19),(18,23)],[(12,55),(26,61),(51,61),(60,53),(18,49)]],[(8,24),(8,48)],[(29,13,15,6),(29,53,15,6),(31,24,15,8),(31,40,15,8),(51,24,18,7),(51,41,18,7),(73,27,12,5),(73,40,12,5)],[(100,30),(111,30),(118,36),(111,42),(100,42)])
ship('raider',[(8,14),(27,21),(46,5),(66,13),(76,23),(104,26),(125,36),(104,46),(76,49),(66,59),(46,67),(27,51),(8,58),(14,42),(9,36),(14,30)],'#80524a','#b37c63','#452d32','#ff9a55', [[(15,15),(42,8),(60,15),(74,29),(38,27)],[(15,57),(42,64),(60,57),(74,43),(38,45)]],[(13,31),(13,41)],[(38,13,12,7),(38,52,12,7),(51,26,15,6),(51,40,15,6)],[(94,30),(112,31),(123,36),(112,41),(94,42)])
ship('drone',[(16,25),(36,12),(76,12),(100,25),(120,31),(124,36),(120,41),(100,47),(76,60),(36,60),(16,47),(5,36)],'#647e90','#9ab2ba','#2c4353','#d8ba68', [[(17,26),(36,14),(74,14),(99,27),(72,30),(29,30)],[(17,46),(36,58),(74,58),(99,45),(72,42),(29,42)]],[(16,36)],[(38,17,23,8),(38,47,23,8),(65,17,12,7),(65,48,12,7)],[(94,30),(111,31),(122,36),(111,41),(94,42)])
ship('interceptor',[(6,9),(27,17),(51,23),(77,22),(104,29),(126,36),(104,43),(77,50),(51,49),(27,55),(6,63),(15,44),(15,28)],'#6c718a','#b3b5c2','#31364e','#80d7fa', [[(9,12),(35,20),(71,27),(46,31),(20,26)],[(9,60),(35,52),(71,45),(46,41),(20,46)]],[(17,36),(16,23),(16,49)],[(30,23,11,5),(30,44,11,5),(50,27,14,5),(50,40,14,5)],[(98,30),(113,31),(123,36),(113,41),(98,42)])
ship('sentinel',[(9,24),(22,9),(52,5),(69,17),(86,17),(106,8),(119,18),(111,30),(126,36),(111,42),(119,54),(106,64),(86,55),(69,55),(52,67),(22,63),(9,48),(17,36)],'#766d86','#c0adbb','#3d2f51','#db9bf3', [[(13,25),(24,12),(50,8),(69,19),(82,19),(91,29),(50,29)],[(13,47),(24,60),(50,64),(69,53),(82,53),(91,43),(50,43)]],[(15,25),(15,47)],[(26,15,15,7),(26,50,15,7),(48,12,12,7),(48,53,12,7),(70,23,12,7),(70,42,12,7)],[(97,29),(111,30),(121,36),(111,42),(97,43)])
# Tileable industrial surfaces. Repeating edge-safe motifs with restrained contrast.
for name in ['hull_plate','deck_grate','bulkhead','panel','hazard']:
    rng=random.Random(2187+len(name)); im=Image.new('RGB',(64,64),'#303e46');d=ImageDraw.Draw(im)
    if name=='hull_plate':
        d.rectangle((0,0,63,63),fill='#43535a'); d.line((0,0,63,0),fill='#718188',width=2);d.line((0,63,63,63),fill='#202a30',width=2);d.line((0,0,0,63),fill='#718188',width=2);d.line((63,0,63,63),fill='#202a30',width=2)
        for x in (5,58):
            for y in (5,58):d.rectangle((x-1,y-1,x+1,y+1),fill='#222e35');d.point((x-1,y-1),fill='#8a999b')
        d.line((10,47,27,47,33,53,49,53),fill='#53646a')
    elif name=='deck_grate':
        for y in range(0,64,8):
            d.rectangle((0,y,63,y+5),fill='#4b5c60');d.line((0,y,63,y),fill='#738386');d.line((0,y+6,63,y+7),fill='#19272d',width=2)
            for x in range(0,64,8):d.rectangle((x+2,y+2,x+5,y+4),fill='#26353c')
    elif name=='bulkhead':
        for x in range(0,64,16):
            d.rectangle((x,0,x+15,63),fill='#36464d');d.rectangle((x+2,0,x+4,63),fill='#607177');d.rectangle((x+11,0,x+13,63),fill='#222d34')
        for y in (7,39):d.line((0,y,63,y),fill='#819092',width=1);d.line((0,y+1,63,y+2),fill='#1d282e',width=2)
    elif name=='panel':
        d.rectangle((2,2,61,61),fill='#202d34',outline='#55686f',width=2);d.rectangle((8,8,55,55),fill='#27363d',outline='#111e26');d.line((10,48,53,48),fill='#485c64');d.rectangle((12,12,27,15),fill='#74938e');d.rectangle((31,12,34,15),fill='#b79855');
        for x in range(13,53,7):d.rectangle((x,22,x+3,43),fill='#1c282e')
    else:
        for y in range(64):
            for x in range(64):d.point((x,y),fill='#9e7740' if (x+y)%16<8 else '#293239')
        d.line((0,0,63,0),fill='#bda46a');d.line((0,63,63,63),fill='#1b242b')
    if name!='hazard':
        for _ in range(170):
            x,y=rng.randrange(1,63),rng.randrange(1,63);r,g,b=im.getpixel((x,y)); v=rng.choice([-5,-3,3,5]);d.point((x,y),fill=tuple(max(0,min(255,c+v)) for c in (r,g,b)))
    save(im,f'textures/{name}.png',f'Industrial {name.replace("_"," ")} repeat-safe tile',True)
# Pixelated space backdrops: multi-scale noise, stars, diffuse dust; no external imagery.
for i,name in enumerate(['deep_space','nebula','relay_field']):
    rng=np.random.default_rng(2187+i); w,h=480,270
    Y,X=np.mgrid[0:h,0:w]; arr=np.zeros((h,w,3),dtype=float);arr[:]=[8,13,24]
    n=np.zeros((h,w))
    for scale,weight in [(8,1),(17,.55),(40,.25),(100,.12)]:
        noise=(rng.random((max(2,int(scale*h/w)),scale))*255).astype('uint8');n+=np.asarray(Image.fromarray(noise).resize((w,h),Image.Resampling.BICUBIC))/255*weight
    n=np.clip((n-.6)*1.5,0,1)
    if i==0:mask=np.exp(-((Y-(h*.55+X*.11))**2)/(2*38**2))*.38;col=[18,41,57]
    elif i==1:mask=np.exp(-((Y-(h*.8-X*.28+18*np.sin(X/65)))**2)/(2*43**2));col=[56,40,68]
    else:mask=np.exp(-((X-w*.68)**2/(2*95**2)+(Y-h*.48)**2/(2*90**2)));col=[28,64,67]
    arr+=n[:,:,None]*mask[:,:,None]*np.array(col)[None,None,:]
    arr+=rng.normal(0,.9,(h,w,1)); im=Image.fromarray(np.uint8(np.clip(arr,0,255)));d=ImageDraw.Draw(im)
    for _ in range(350):
        x,y=int(rng.integers(0,w)),int(rng.integers(0,h));v=int(rng.choice([40,60,90,125,180,230],p=[.25,.30,.22,.14,.07,.02]));d.point((x,y),fill=(v,min(255,v+10),min(255,v+18)))
        if v>=180 and 1<x<w-2 and 1<y<h-2:
            for xx,yy in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:d.point((xx,yy),fill=(v//3,v//3+6,v//3+10))
    if i==2:
        # far silhouette of an orbital relay, built from angular broken ring segments
        cx,cy=363,122
        for st,en in [(11,103),(125,192),(211,329)]:
            d.arc((cx-37,cy-37,cx+37,cy+37),st,en,fill='#283e48',width=5);d.arc((cx-34,cy-34,cx+34,cy+34),st,en,fill='#51666a',width=1)
        d.polygon([(cx-3,cy-48),(cx+2,cy-48),(cx+4,cy+47),(cx-5,cy+47)],fill='#344953');d.rectangle((cx-10,cy-8,cx+10,cy+8),fill='#22343f');d.rectangle((cx-2,cy-2,cx+2,cy+2),fill='#7da49f')
    save(im.resize((960,540),Image.Resampling.NEAREST),f'backgrounds/{name}.png','Original procedural space backdrop; no text')
# System symbols. Hand-authored 16x16 pixel geometry, enlarged to 32x32.
icons={
'bridge': [('poly',[(2,13),(2,6),(5,3),(11,3),(14,6),(14,13)]),('rect',(5,6,10,9))],
'reactor':[('poly',[(8,1),(14,4),(14,11),(8,15),(2,11),(2,4)]),('poly',[(8,4),(5,9),(8,9),(7,13),(11,7),(8,7)])],
'weapons':[('poly',[(2,6),(9,6),(9,4),(14,4),(14,7),(9,7),(9,10),(5,10),(5,13),(2,13)]),('line',[(10,10),(14,10)])],
'shields':[('poly',[(8,1),(14,4),(13,10),(8,15),(3,10),(2,4)]),('line',[(8,4),(8,11)])],
'engines':[('poly',[(2,3),(11,3),(14,8),(11,13),(2,13),(5,8)]),('line',[(1,5),(1,11)])],
'life_support':[('rect',(2,2,13,13)),('line',[(4,8),(6,8),(7,5),(9,11),(10,8),(12,8)])],
'medbay':[('rect',(2,2,13,13)),('rect',(7,4,8,11)),('rect',(4,7,11,8))],
'cargo':[('rect',(2,4,13,13)),('line',[(2,7),(13,7)]),('line',[(6,4),(6,13)])],
'fuel':[('poly',[(6,2),(10,2),(10,4),(12,5),(12,14),(4,14),(4,5),(6,4)]),('line',[(6,9),(10,9)])],
'supplies':[('rect',(2,5,13,13)),('rect',(5,2,10,5)),('line',[(4,9),(11,9)])],
'scrap':[('poly',[(2,5),(5,2),(11,3),(14,8),(11,13),(4,14),(2,10)]),('line',[(4,5),(11,11)])],
'parts':[('poly',[(2,6),(5,6),(5,2),(10,2),(10,5),(13,5),(13,10),(10,10),(10,13),(5,13),(5,10),(2,10)]),('rect',(6,6,9,9))],
'signal':[('line',[(2,5),(5,2),(10,2),(13,5)]),('line',[(4,8),(6,6),(9,6),(11,8)]),('rect',(7,10,8,11)),('line',[(8,11),(8,14)])],
'repair':[('poly',[(2,12),(8,6),(7,3),(10,1),(10,5),(13,5),(13,2),(15,5),(13,8),(10,8),(4,14)]),('rect',(3,12,4,13))],
'alert':[('poly',[(8,1),(15,14),(1,14)]),('line',[(8,5),(8,9)]),('rect',(8,11,8,11))]
}
for name,ops in icons.items():
    im=Image.new('RGBA',(16,16));d=ImageDraw.Draw(im);fg='#e0b66e' if name in ('alert','signal','fuel') else '#92ccc4';dark='#17343d'
    for idx,(op,coords) in enumerate(ops):
        color=fg if idx==0 or name in ('signal','repair') else dark
        if op=='poly':d.polygon(coords,fill=color)
        if op=='rect':d.rectangle(coords,fill=color)
        if op=='line':d.line(coords,fill=color,width=1 if idx else 2)
    save(im.resize((32,32),Image.Resampling.NEAREST),f'icons/{name}.png',f'{name.replace("_"," ").title()} symbol; use alongside a text label')
(ROOT/'asset-manifest.json').write_text(json.dumps({'version':'0.1','basePath':'public/assets/','assets':manifest},indent=2))
# Preview/contact sheet, not part of game runtime.
W,H=1120,930; p=Image.new('RGB',(W,H),'#101923');d=ImageDraw.Draw(p)
font='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
f=lambda n,b=False:ImageFont.truetype(bold if b else font,n)
d.text((32,25),'DEAD SIGNAL  /  ART TEST 01',font=f(30,True),fill='#d9e2d9');d.text((34,68),'Industrial salvage fleet  •  original pixel assets',font=f(16),fill='#91a7a8')
for j,n in enumerate(['wayfarer','raider','drone','interceptor','sentinel']):
    x=32+(j%3)*354;y=112+(j//3)*176;d.rectangle((x,y,x+332,y+156),fill='#151f2b',outline='#3c5058');s=Image.open(A/f'ships/{n}.png');p.paste(s,(x+38,y-4),s);d.text((x+12,y+133),n.upper(),font=f(15,True),fill='#c6d5d0')
d.text((32,465),'SURFACE TILES',font=f(18,True),fill='#e1b56a')
for j,n in enumerate(['hull_plate','deck_grate','bulkhead','panel','hazard']):
    x=32+j*209;y=495;t=Image.open(A/f'textures/{n}.png').resize((96,96),Image.Resampling.NEAREST);p.paste(t,(x,y));p.paste(t,(x+96,y));d.text((x,y+101),n,font=f(14),fill='#b2c2c2')
d.text((32,630),'SECTOR BACKDROPS',font=f(18,True),fill='#e1b56a')
for j,n in enumerate(['deep_space','nebula','relay_field']):
    x=32+j*354;y=662;b=Image.open(A/f'backgrounds/{n}.png').resize((332,187));p.paste(b,(x,y));d.rectangle((x,y,x+332,y+187),outline='#3c5058');d.text((x+6,y+191),n,font=f(14),fill='#b2c2c2')
for j,n in enumerate(icons):
    s=Image.open(A/f'icons/{n}.png');p.paste(s,(32+j*68,884),s)
p.save(ROOT/'art-preview.png')
print(len(manifest),'assets')
