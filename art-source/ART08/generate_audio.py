"""Dead Signal ART08 — original procedural audio, no external samples.
Requires numpy, scipy, soundfile and ffmpeg (MP3 fallback/preview only).
Run from any directory; paths are relative to this script.
"""
from pathlib import Path
import json, math, subprocess, zipfile
import numpy as np
from scipy.signal import butter, sosfilt
import soundfile as sf
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'public/assets/audio'; SRC=ROOT/'art-source/ART08'
SR=44100
rng=np.random.default_rng(2187)
manifest=[]
def ts(d): return np.arange(round(d*SR),dtype=np.float64)/SR
def hz(m): return 440*2**((m-69)/12)
def noise(n,low=None,high=None):
    x=rng.normal(0,1,n)
    if low and high: x=sosfilt(butter(2,[low,high],fs=SR,btype='bandpass',output='sos'),x)
    elif high: x=sosfilt(butter(2,high,fs=SR,output='sos'),x)
    return x/(np.std(x)+1e-9)
def env(t,a=.015,r=.12): return np.minimum(1,t/max(a,1e-5))*np.minimum(1,np.maximum(0,(len(t)/SR-t)/max(r,1e-5)))
def sweep(t,f0,f1): return np.sin(2*np.pi*(f0*t+(f1-f0)*t*t/(2*max(t[-1],.0001))))
def pan(x,p=0): return np.column_stack((x*np.sqrt((1-p)/2),x*np.sqrt((1+p)/2)))
def put(buf,x,start,p=0):
    ix=(np.arange(len(x))+round(start*SR))%len(buf)
    stereo=pan(x,p)
    # notes are shorter than a loop; wrap tails to preserve continuity
    cut=min(len(x),len(buf)-ix[0]); buf[ix[0]:ix[0]+cut]+=stereo[:cut]
    if cut<len(x): buf[:len(x)-cut]+=stereo[cut:]
def note(m,d,kind):
    t=ts(d); f=hz(m); w=2*np.pi*f*t
    if kind=='pad':
        x=(np.sin(w)+.28*np.sin(w*2+.45*np.sin(2*np.pi*.17*t))+.20*np.sin(w*1.003)+.13*np.sin(w*.997))/1.6
        return x*env(t,min(.8,d*.3),min(1.4,d*.45))*(.85+.15*np.sin(2*np.pi*.16*t))
    if kind=='bass': return (.8*np.sin(w)+.18*np.sin(2*w)+.07*np.sin(3*w))*env(t,.035,.15)*np.exp(-t*.65)
    if kind=='bell': return (np.sin(w+.45*np.exp(-t*4)*np.sin(2.01*w))+.18*np.sin(3*w)*np.exp(-t*5))*env(t,.012,.16)*np.exp(-t*2.8)
    return (.65*np.sin(w)+.25*np.sin(2*w)+.1*np.sin(3*w))*env(t,.01,.1)*np.exp(-t*5)
def norm(x,peak):
    x=np.asarray(x); x=x-np.mean(x,axis=0); return (x/max(np.max(np.abs(x)),1e-8)*peak).astype('float32')
def save(name,x,group,loop,desc,peak):
    x=norm(x,peak); d=OUT/group; d.mkdir(parents=True,exist_ok=True)
    ext='ogg' if loop else 'wav'; path=d/f'{name}.{ext}'
    if loop:
        # Vorbis supports gapless playback; MP3 is a compatibility fallback.
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac',str(x.shape[1]),'-i','pipe:0','-c:a','libvorbis','-q:a','4',str(path)],input=x.tobytes(),check=True)
        mp3=d/f'{name}.mp3'; subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),'-codec:a','libmp3lame','-q:a','4',str(mp3)],check=True)
    else: sf.write(path,x,SR,subtype='PCM_16')
    row={'id':name,'category':group,'path':str(path.relative_to(ROOT/'public')),'loop':loop,'durationSeconds':round(len(x)/SR,4),'sampleRate':SR,'channels':1 if x.ndim==1 else x.shape[1],'description':desc,'peakTarget':peak}
    if loop: row['fallbackPath']=str(mp3.relative_to(ROOT/'public')); row['loopStartSeconds']=0; row['loopEndSeconds']=len(x)/SR
    manifest.append(row); return path

def track(name,bpm,chords,style,desc):
    beat=60/bpm; bar=4*beat; length=round(16*bar*SR); buf=np.zeros((length,2))
    for b in range(16):
        c=chords[(b//2)%len(chords)]; start=b*bar; root=c[0]-12
        if b%2==0:
            for i,m in enumerate(c): put(buf,note(m,bar*2+.45,'pad')*(.105 if style!='combat' else .075),start-.22,[-.68,.55,-.25,.35][i%4])
        if style in ('combat','title'):
            seq=[root,root,root+12,root,root+7,root,root+12,root+7]
            for j,m in enumerate(seq):
                if style=='title' and j%2: continue
                put(buf,note(m,beat*.67,'bass')*.16,start+j*beat/2,0)
        else: put(buf,note(root,bar*.95,'bass')*.19,start,0)
        ar=[c[0],c[2],c[1],c[3],c[2],c[1],c[3],c[2]]
        for j,m in enumerate(ar):
            if style in ('explore','relay') and (j+b)%3: continue
            if style=='title' and b<4 and j%2: continue
            put(buf,note(m+12,beat*(1.35 if style!='combat' else .66),'bell' if style!='combat' else 'pluck')*(.075 if style!='combat' else .085),start+j*beat/2,(-1)**j*.52)
        if style=='combat':
            for j in range(4):
                t=ts(.22); kick=sweep(t,110,42)*np.exp(-t*18)*env(t,.002,.03)
                put(buf,kick*.21,start+j*beat)
                if j in (1,3):
                    t=ts(.16); hit=noise(len(t),1300,8500)*np.exp(-t*25)*env(t,.003,.025)
                    put(buf,hit*.035,start+j*beat,.15)
        if style=='title' and b>=4 and b%2==0:
            for j,offset in enumerate([12,7,10,5]): put(buf,note(c[0]+offset,beat*1.7,'bell')*.10,start+j*beat,-.12)
        if style=='relay' and b%4==0:
            for j,m in enumerate([c[2]+12,c[1]+12,c[3]+12]): put(buf,note(m,beat*2.8,'bell')*.10,start+j*beat*1.5,.30)
    wet=buf.copy()
    for delay,gain in [(0.173,.12),(.317,.10),(.481,.065),(.713,.04)]: wet+=np.roll(buf[:,::-1],round(delay*SR),axis=0)*gain
    return save(name,wet,'music',True,desc,.42)

chords=[[50,53,57,60],[46,50,53,57],[48,52,55,59],[45,48,52,55]]
track('dead_signal_theme',80,chords,'title','Main menu: mournful minor-key synth theme with pulsing bass and bell motif.')
track('silent_lanes',64,[[50,53,57,64],[46,50,53,60],[43,46,50,57],[48,52,55,62]],'explore','Exploration: slow spacious pads and isolated electronic notes.')
track('hostile_contact',112,[[38,50,53,57],[34,46,50,53],[36,48,52,55],[33,45,48,52]],'combat','Combat: restrained rhythmic urgency, not a reaction timer.')
track('beyond_the_relay',60,[[48,55,58,62],[49,56,60,65],[45,52,55,59],[46,53,57,60]],'relay','Anomaly and story: dissonant, drifting signal motif.')

def ambience(name,desc,kind):
    t=ts(12); dur=len(t)/SR
    # integer-cycle components and periodic modulation produce a seamless loop.
    def sin(f,phase=0): return np.sin(2*np.pi*round(f*dur)/dur*t+phase)
    if kind=='bridge': x=.55*sin(55)+.17*sin(110)+.10*sin(165)+.09*sin(218)*(1+.35*sin(.25)); y=.12*sin(275,.7)
    elif kind=='engine': x=(.60*sin(38)+.24*sin(76)+.12*sin(114))*(.86+.14*sin(.5)); y=.08*sin(192,.8)+.04*sin(256)
    else: x=.35*sin(49)+.18*sin(98)+.15*sin(147)*(1+.6*sin(.33)); y=.12*sin(311,.8)*(1+.6*sin(.5))
    # band-limited periodic noise made in the Fourier domain
    f=np.fft.rfftfreq(len(t),1/SR); z=rng.normal(size=len(f))+1j*rng.normal(size=len(f)); z*=np.exp(-((f-(180 if kind=='engine' else 380))/(170 if kind=='engine' else 290))**2); z[0]=0; n=np.fft.irfft(z,n=len(t)); n/=np.std(n)+1e-9
    x+=.11*n; save(name,np.column_stack((x+y,x-y)),'ambience',True,desc,.22)
ambience('bridge_hum','Low electrical bridge ambience.','bridge')
ambience('engine_room','Low mechanical reactor/engine drone.','engine')
ambience('derelict_air','Sparse machinery ambience for abandoned vessels.','derelict')

def effect(name,d,desc,fn,group='sfx',peak=.55):
    t=ts(d); x=fn(t)*env(t,.004,min(.055,d*.35)); return save(name,x,group,False,desc,peak)
def tone(t,f): return np.sin(2*np.pi*f*t)
def two(t,a,b):
    mid=t[-1]*.5; w=np.clip((t-mid+.006)/.012,0,1); return ((1-w)*tone(t,a)+w*tone(t,b))*np.exp(-t*3)
effect('focus',.085,'Optional gentle focus movement cue.',lambda t: tone(t,640)*np.exp(-t*28),'ui',.19)
effect('select',.18,'Selection confirmed.',lambda t: two(t,540,760),'ui',.25)
effect('back',.17,'Return or cancel.',lambda t: two(t,620,380),'ui',.25)
effect('unavailable',.22,'Disabled action feedback; pair with explanation.',lambda t: (tone(t,230)+.22*tone(t,345))*np.exp(-t*7),'ui',.24)
effect('turn_commit',.27,'Turn committed.',lambda t: two(t,380,570)+.18*tone(t,190),'ui',.30)
effect('pulse_laser',.26,'Pulse weapon discharge.',lambda t: sweep(t,1600,190)*np.exp(-t*9)+.12*noise(len(t),600,6500)*np.exp(-t*18))
effect('missile_launch',.65,'Missile launch and thrust.',lambda t: .65*noise(len(t),140,2200)*np.exp(-t*3)+.30*sweep(t,240,68)*np.exp(-t*4))
effect('shield_hit',.43,'Shield absorbs an impact.',lambda t: sweep(t,1250,450)*np.exp(-t*9)+.32*tone(t,940)*np.exp(-t*7)+.1*noise(len(t),900,5000))
effect('hull_impact',.36,'Metal hull strike.',lambda t: .6*noise(len(t),85,1900)*np.exp(-t*14)+.55*sweep(t,125,43)*np.exp(-t*11))
effect('explosion',1.3,'Distant ship or system explosion.',lambda t: .75*noise(len(t),45,1600)*np.exp(-t*3.6)+.45*sweep(t,90,28)*np.exp(-t*4.5),peak=.62)
effect('hull_breach',.95,'Short decompression hiss; no sustained alarm.',lambda t: noise(len(t),900,7200)*np.exp(-t*3.3)+.13*sweep(t,350,140)*np.exp(-t*4))
effect('repair',.55,'System restored.',lambda t: two(t,490,740)+.13*noise(len(t),1400,5500)*np.exp(-t*9),peak=.38)
effect('fire_alert',.48,'Fire detected; one-shot notification.',lambda t: (tone(t,490)+.2*tone(t,980))*(.5+.5*tone(t,5))*np.exp(-t*2.5),peak=.34)
effect('low_oxygen',.6,'Low oxygen warning; one shot.',lambda t: two(t,310,260),peak=.34)
effect('system_offline',.52,'System disabled.',lambda t: sweep(t,520,110)*np.exp(-t*4)+.15*tone(t,155),peak=.35)
effect('jump',1.45,'Hyperspace transition.',lambda t: .55*sweep(t,80,1050)*np.sin(np.pi*t/t[-1])**2+.3*noise(len(t),140,2200)*np.sin(np.pi*t/t[-1])**2)
effect('dock',.7,'Docking clamps engage.',lambda t: .52*noise(len(t),85,1450)*np.exp(-t*7)+.4*tone(t,105)*np.exp(-t*5)+.25*np.exp(-((t-.33)/.045)**2)*tone(t,240))
effect('radio_static',.82,'Intercepted transmission texture, no speech.',lambda t: noise(len(t),450,3500)*(.42+.28*tone(t,8)+.2*tone(t,13)),peak=.32)
effect('signal_found',.84,'Evidence acquired.',lambda t: sum(tone(t,f)*np.exp(-((t-.14-i*.23)/.13)**2) for i,f in enumerate([440,660,880])),peak=.35)
effect('reward',.65,'Supplies or reward acquired.',lambda t: sum(tone(t,f)*np.exp(-((t-.1-i*.19)/.105)**2) for i,f in enumerate([392,523,659])),peak=.31)
effect('victory',1.65,'Encounter victory.',lambda t: sum(tone(t,f)*np.exp(-((t-.25-i*.30)/.23)**2) for i,f in enumerate([293.66,440,587.33,698.46])),peak=.39)
effect('defeat',1.5,'Encounter defeat or campaign failure.',lambda t: sum(tone(t,f)*np.exp(-((t-.28-i*.35)/.24)**2) for i,f in enumerate([293.66,233.08,146.83])),peak=.35)

(OUT/'art08-manifest.json').write_text(json.dumps({'pack':'ART08','version':1,'origin':'Original procedural synthesis; no third-party samples','assets':manifest,'suggestedSettings':{'musicVolume':.35,'ambienceVolume':.20,'sfxVolume':.55,'uiVolume':.45,'focusCueEnabled':False,'duckMusicDuringSpeech':True}},indent=2)+'\n')
# Validate decoded assets, not merely headers.
for a in manifest:
    for key in ['path']+(['fallbackPath'] if a['loop'] else []):
        p=ROOT/'public'/a[key]; sr=SR; raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(p),'-f','f32le','-acodec','pcm_f32le','pipe:1']); data=np.frombuffer(raw,dtype='<f4').reshape(-1,a['channels'])
        assert sr==SR and data.shape[1]==a['channels'] and np.isfinite(data).all() and np.max(np.abs(data))<.99, p
        assert abs(len(data)/sr-a['durationSeconds'])<.12,p
print('Validated',len(manifest),'logical sounds;',sum(1+bool(a.get('fallbackPath')) for a in manifest),'audio files')
