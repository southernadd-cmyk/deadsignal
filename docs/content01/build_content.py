from pathlib import Path
import json,re,collections,hashlib
BASE=Path(__file__).resolve().parent
OUT=BASE.parents[1]/'content'/'dead-signal'/'encounters.content01.json'
RES={'fuel','supplies','scrap','parts','hull','oxygen'}
SYSTEMS={'bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'}
SKILLS={'navigation','engineering','gunnery','medicine','diplomacy'}
FACTIONS={'relay_authority','free_haulers','choir_of_silence'}
CLUES={'relay_log','echo_map','crew_manifest','source_key'}
RECRUITS={'sana','tomas','elias','vesper','amara','kit','dax','lyra','rafi'}
ENEMIES={'raider','drone','interceptor','sentinel'}
ART={'salvage':'derelict','rescue':'rescue','merchant':'dock','anomaly':'anomaly','diplomacy':'dock','combat':'derelict','crew':'dock','engineering':'relay_interior','medical':'rescue','signal':'relay_interior'}
SPECIAL={'The Last Cargo':('salvage_boarding',['nia'],'derelict'),'Three Knocks':('survivor_dilemma',['mara','ivo'],'rescue'),'A Flag in the Airlock':('faction_negotiation',['mara'],'dock'),'The Warm Bulkhead':('reactor_emergency',['ivo'],'relay_interior'),'Fever in the Mess':('medical_emergency',['mara'],'rescue'),'A Key in the Noise':('signal_evidence',['mara','ivo','nia'],'anomaly')}
LABELS={'fuel':'fuel','supplies':'supplies','scrap':'scrap','parts':'spare parts','hull':'hull HP','oxygen':'oxygen','morale':'morale for each conscious crew member','fatigue':'fatigue for each conscious crew member','crew_hp':'HP for each living crew member'}
def parse(s):
    effects=[]; req=[]; combat=None
    if s=='0':return effects,req,combat
    for v in s.split(','):
        if v.startswith('require.'):
            a=v.split('.'); kind=a[1]; key=a[2];
            if kind=='clue': assert key in CLUES; req.append({'type':'hasClue','id':key})
            elif kind=='standing': key,n=key.split(':'); assert key in FACTIONS; req.append({'type':'minStanding','id':key,'value':int(n)})
            else:raise ValueError(v)
        elif v.startswith('combat.'):
            combat=v.split('.')[1]; assert combat in ENEMIES
        else:
            m=re.fullmatch(r'([a-z_.]+)([+-]\d+)',v); assert m,v
            key,delta=m.group(1),int(m.group(2)); assert delta!=0
            if key in RES: effects.append({'type':'resourceDelta','id':key,'delta':delta})
            elif key in {'morale','fatigue','crew_hp'}:effects.append({'type':'crewDelta','id':key,'delta':delta,'target':'allLiving' if key=='crew_hp' else 'allConscious'})
            else:
                kind,id=key.split('.'); allowed={'standing':FACTIONS,'system':SYSTEMS,'clue':CLUES,'recruit':RECRUITS}; assert id in allowed[kind],v
                if kind in {'clue','recruit'}:assert delta==1; effects.append({'type':'addClue' if kind=='clue' else 'recruit','id':id})
                else: effects.append({'type':'standingDelta' if kind=='standing' else 'integrityDelta','id':id,'delta':delta})
    return effects,req,combat

def desc(e):
    t=e['type']; k=e['id']; name=k.replace('_',' ')
    if t=='addClue':return 'Record clue: '+name+' (if new)'
    if t=='recruit':return 'Recruit '+name.title()+' (free berth required; not previously recruited)'
    if t=='standingDelta':name+=' standing'
    elif t=='integrityDelta':name+=' integrity'
    else:name=LABELS.get(k,name)
    return f"{e['delta']:+d} {name}"
def outcome(s,result):
    effects,req,combat=parse(s)
    return {'text':result,'effects':effects,'next':{'type':'combat','enemyId':combat} if combat else {'type':'resolve'}},req

def summarize(o):
    return '; '.join([desc(e) for e in o['effects']]+(['Begin combat: '+o['next']['enemyId']] if o['next']['type']=='combat' else [])) or 'No additional resource or stat changes'
def choice(raw,i):
    p=raw.split('~'); assert len(p) in (3,6),p
    c={'id':f'c{i}','label':p[0],'requirements':[]}
    if len(p)==3:
        o,req=outcome(p[1],p[2]); c.update(outcomes={'fixed':o},requirements=req,preview=summarize(o))
    else:
        assert p[1].startswith('?'); skill=p[1][1:]; assert skill in SKILLS
        s,sr=outcome(p[2],p[3]); f,fr=outcome(p[4],p[5]); c.update(check={'skill':skill,'threshold':2,'qualifiedSuccessPercent':75,'unqualifiedSuccessPercent':40,'crewSelection':'bestEligible','requiresConsciousCrew':True},outcomes={'success':s,'failure':f},requirements=sr+fr,preview=f'{skill.title()} check: 75% with eligible skill 2+, otherwise 40%. Success: {summarize(s)}. Failure: {summarize(f)}.')
    # Worst-case affordability; only inventory resources are spends. Other damage is warned and bounded by engine.
    mins={}
    for o in c['outcomes'].values():
        totals=collections.Counter()
        for e in o['effects']:
            if e['type']=='resourceDelta' and e['id'] in {'fuel','supplies','scrap','parts'} and e['delta']<0:totals[e['id']]+=-e['delta']
            if e['type']=='recruit':c['requirements'].append({'type':'canRecruit','id':e['id']})
        for k,n in totals.items():mins[k]=max(mins.get(k,0),n)
    c['requirements'] += [{'type':'minResource','id':k,'value':n} for k,n in mins.items()]
    c['requirements'] = list({json.dumps(r,sort_keys=True):r for r in c['requirements']}.values())
    c['confirm']=any(e['type']=='resourceDelta' and e['delta']<0 or e['type']=='integrityDelta' and e['delta']<0 or e['type']=='recruit' for o in c['outcomes'].values() for e in o['effects']) or any(o['next']['type']=='combat' for o in c['outcomes'].values())
    return c

LEAVE_LINES=['You log the coordinates and swing back onto the plotted route.', 'The helm brings the Wayfarer back onto the plot.', 'You leave it behind and get back to the route.', 'Nothing more to do here. The Wayfarer moves on.', 'You mark the spot on the chart and carry on.', 'The crew stand down and the ship returns to its heading.']
def leave(k=0):return {'id':'leave','label':'Leave encounter','requirements':[],'preview':'No additional resource or stat changes; normal travel upkeep still applies.','confirm':False,'outcomes':{'fixed':{'text':LEAVE_LINES[k%len(LEAVE_LINES)],'effects':[],'next':{'type':'resolve'}}}}
def scene_art(category,title):
    a,crew,fallback=SPECIAL.get(title,(ART[category],[],ART[category]));return {'path':f'assets/events/{a}.png','requiredLivingCrewIds':crew,'fallbackPath':f'assets/events/{fallback}.png'}
enc=[]; bytitle={}
for i,line in enumerate((BASE/'encounters-source.txt').read_text(encoding='utf-8').splitlines()[1:],1):
    cat,title,scene,*raw=line.split('|'); assert len(raw)==3
    cs=[choice(r,n) for n,r in enumerate(raw,1)]
    if cat!='combat':cs.append(leave(i))
    sectors=['the_drift','the_shattered_relay','the_quiet_beyond']
    if cat=='signal':sectors=sectors[1:] if i>=96 else sectors
    if title=='Sentinel at the Gate':sectors=['the_shattered_relay','the_quiet_beyond']
    eid=f'c01_{i:03d}'
    event={'id':eid,'title':title,'category':cat,'sectorIds':sectors,'oncePerRun':True,'weight':1,'startSceneId':'start','scenes':[{'id':'start','title':title,'text':scene,'art':scene_art(cat,title),'choices':cs}]}
    enc.append(event);bytitle[title]=event
for line in (BASE/'followups-source.txt').read_text(encoding='utf-8').splitlines()[1:]:
    title,n,sub,text,*raw=line.split('|');e=bytitle[title]; assert len(raw)==3
    c=e['scenes'][0]['choices'][int(n)-1];
    # Only link successful checks (failure resolves the root as before).
    o=c['outcomes'].get('fixed',c['outcomes'].get('success')); assert o['next']['type']=='resolve';o['next']={'type':'scene','sceneId':'followup'}; c['preview']+='; opens a follow-up decision on '+('success' if 'check' in c else 'selection')
    e['scenes'].append({'id':'followup','title':sub,'text':text,'art':scene_art(e['category'],''),'choices':[choice(r,i) for i,r in enumerate(raw,1)]+[leave(len(enc)+int(n))]})
pack={'schemaVersion':'1.0.0-proposed','packId':'CONTENT01','encounters':enc}
OUT.parent.mkdir(parents=True,exist_ok=True);OUT.write_text(json.dumps(pack,indent=2,ensure_ascii=False)+'\n',encoding='utf-8',newline='\n')
print(OUT, len(enc),'encounters',sum(len(e['scenes']) for e in enc),'scenes')
