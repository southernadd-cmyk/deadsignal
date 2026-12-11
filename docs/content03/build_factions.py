from pathlib import Path
from collections import Counter
import json
from faction_source import GROUPS, MISSIONS, RELATIONS, HISTORY, DIALOGUE
ROOT=Path(__file__).resolve().parents[2]
SECTORS=['the_drift','the_shattered_relay','the_quiet_beyond']
TYPES={'res':'resourceDelta','standing':'standingDelta','clue':'addClue'}
NAMES={'parts':'spare parts','hull':'hull HP'}
TIERS=['hostile','wary','neutral','receptive','trusted']
def title(x): return NAMES.get(x,x.replace('_',' '))
def effects(raw):
    out=[]
    for token in raw.split():
        t,i,*d=token.split(':'); e={'type':TYPES[t],'id':i}
        if d:e['delta']=int(d[0])
        out.append(e)
    return out
def preview(es):
    return '; '.join(('Record clue: '+title(e['id'])+' (if new)') if e['type']=='addClue' else f"{e['delta']:+d} {title(e['id'])}"+(' standing' if e['type']=='standingDelta' else '') for e in es) or 'No additional resource or stat changes'
def outcome(t,e):return {'text':t,'effects':effects(e),'next':{'type':'resolve'}}
def choice(i,c):
    label,*rest=c; check=None; req=[]
    if len(rest)==5:
        skill,st,se,ft,fe=rest; check={'skill':skill,'threshold':2,'crewSelection':'bestEligible','requiresConsciousCrew':True,'qualifiedSuccessPercent':75,'unqualifiedSuccessPercent':40}; outs={'success':outcome(st,se),'failure':outcome(ft,fe)}
        p=f'{skill.title()} check: 75% with eligible skill 2+, otherwise 40%. Success: {preview(outs["success"]["effects"])}. Failure: {preview(outs["failure"]["effects"])}.'
    else:
        t,e,*extra=rest; outs={'fixed':outcome(t,e)};p=preview(outs['fixed']['effects']);
        if extra:
            for typ,id,v in extra[0]:req.append({'type':typ,'id':id,**({'value':v} if v is not None else {})})
    need=Counter()
    for o in outs.values():
        costs=Counter()
        for e in o['effects']:
            if e['type']=='resourceDelta' and e['delta']<0:costs[e['id']]+=-e['delta']
        need |= costs
    req.extend({'type':'minResource','id':k,'value':v} for k,v in sorted(need.items()))
    if any(r['type']=='hasClue' for r in req):p+='; requires '+', '.join(title(r['id']) for r in req if r['type']=='hasClue')
    return {'id':f'c{i}','label':label,'requirements':req,'preview':p,'confirm':bool(need or check or any(e.get('delta',0)<0 for o in outs.values() for e in o['effects'])),'outcomes':outs,**({'check':check} if check else {})}
# Exact check field names copied from CONTENT01.
mission_list=[]; group_list=[]
for id,name,standing,parent,leader,office,origin,agenda,contradiction,policy,art in GROUPS:
    group_list.append({'id':id,'name':name,'standingId':standing,'parentId':parent,'leader':{'name':leader,'office':office,'portraitPath':None},'history':origin,'agenda':agenda,'internalTension':contradiction,'sourcePolicy':policy,'artPath':f'assets/events/{art}.png','dialogueByTier':dict(zip(TIERS,DIALOGUE[id]))})
for n,(gid,t,txt,art,sector,choices) in enumerate(MISSIONS,1):
    cs=[choice(i,c) for i,c in enumerate(choices,1)];cs.append({'id':'leave','label':'Leave encounter','requirements':[],'preview':'No additional changes; normal travel upkeep still applies.','confirm':False,'outcomes':{'fixed':outcome('You leave without taking a position on the dispute.','')}})
    path=f'assets/events/{art}.png';mission_list.append({'id':f'c03_{n:03d}','title':t,'category':'diplomacy','organisationId':gid,'sectorIds':SECTORS[sector:],'oncePerRun':True,'weight':1,'startSceneId':'start','scenes':[{'id':'start','title':t,'text':txt,'art':{'path':path,'requiredLivingCrewIds':[],'fallbackPath':path},'choices':cs}]})
pack={'schemaVersion':'1.0.0-proposed','packId':'CONTENT03','organisations':group_list,'history':[{'period':p,'text':t,'visibility':'developer_only' if i==1 else 'public'} for i,(p,t) in enumerate(HISTORY)],'relations':[{'groupA':a,'groupB':b,'type':t,'description':d} for a,b,t,d in RELATIONS], 'standingRules':{'ids':['relay_authority','free_haulers','choir_of_silence'],'initial':0,'min':-3,'max':3,'tiers':[{'id':'hostile','min':-3,'max':-2},{'id':'wary','min':-1,'max':-1},{'id':'neutral','min':0,'max':0},{'id':'receptive','min':1,'max':1},{'id':'trusted','min':2,'max':3}], 'trade':{'trusted':{'threshold':2,'firstEligiblePurchaseDiscount':1,'minimumPrice':1,'eligibleItems':['fuel','supplies','parts','hull_repair','recruit'],'scope':'dock_visit','stackGroup':'dock_discount'},'hostile':{'threshold':-2,'firstOptionalPurchaseSurcharge':1,'eligibleItems':['recruit'],'scope':'dock_visit'},'neutral':{'modifier':0},'essentialAccessAlwaysAvailable':True,'dockVisitDefinition':'Unique persisted node visit; do not reset on closing or reopening merchant UI.','discountStackRule':'Use the largest single eligible discount (faction, Negotiator, Vesper); mark all currently eligible first-purchase discounts consumed on that purchase. Never discount a price below 1.','merchantAffiliation':'Explicit organisationId on merchant; unaligned merchants use neutral pricing.'},'authoritySupportThreshold':2,'automaticRivalStandingChanges':False},'encounters':mission_list}
(ROOT/'content/dead-signal/factions.content03.json').write_text(json.dumps(pack,indent=2,ensure_ascii=False)+'\n')
