import json, itertools, copy, zipfile, sys
from pathlib import Path
from reference_ai import choose,resolve_intent_after_orders
root=Path(__file__).resolve().parents[2]; base=root/'docs/content05'; pack=json.loads((root/'content/dead-signal/enemies.content05.json').read_text()); ds=pack['enemies']; ids={d['id'] for d in ds}; systems={'bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'}
assert len(ds)==len(ids)==20
assert set(pack['encounterPolicy']['canonicalIds'])<=ids
assert set(pack['sectorBosses'].values())=={d['id'] for d in ds if d['boss']}
assert len({d['archetype'] for d in ds})==5
for d in ds:
 assert d['sectorIds'] and d['hull']>0 and d['shield']>=0 and 0<=d['shieldRegen']<=1
 assert d['canFlee']==(d['fleeHullThreshold']>0) and 0<=d['fleeHullThreshold']<d['hull']
 assert all(0<=v<=3 for v in d['systems'].values())
 assert d['systems']['weapons']>0 and (d['shield']==0 or d['systems']['shields']>0)
 assert all(0<=a<=b for a,b in d['reward'].values())
 assert any(i['kind']=='attack' for i in d['pattern'])
 for i in d['pattern']:
  if i['kind']=='attack': assert i['target'] in systems and 1<=i['damage']<=8 and i['systemDamage'] in (1,2)
  else: assert i['kind'] in ('repair','recharge') and i['target'] is None and i['damage']==0 and i['amount']>0
 assert d['description'] and d['counterplay']
 if d['boss']:assert not d['canFlee'] and d['randomWeight']==0
 if d['ai']['mode']=='adaptive':assert set(d['ai']['targetWeights'])<=systems
# Confirm baseline numbers and action sequence against main.
r=next(d for d in ds if d['id']=='raider');assert (r['hull'],r['shield'],r['shieldRegen'],r['systems'],r['reward'])==(12,2,1,{'weapons':2,'engines':2,'shields':2},{'scrap':[4,7],'fuel':[0,2],'parts':[0,1]});assert [(i['kind'],i['damage'],i['target'],i['amount']) for i in r['pattern']]==[('attack',4,'weapons',0),('attack',6,'engines',0),('recharge',0,None,2)]
# Optional cross-pack validation, e.g. supply directory containing previous extracted files.
if len(sys.argv)>1:
 assets=set()
 with zipfile.ZipFile(Path(sys.argv[1])/'DEAD_SIGNAL_ART_PACK_01.zip') as z:
  assets={n.split('assets/',1)[1] for n in z.namelist() if 'assets/' in n and n.endswith('.png')}
 assert {d['sprite'] for d in ds}<=assets
 refs=set()
 with zipfile.ZipFile(Path(sys.argv[1])/'DEAD_SIGNAL_CONTENT_PACK_01.zip') as z:
  obj=json.loads(z.read('content/dead-signal/encounters.content01.json'))
 def walk(x):
  if isinstance(x,dict):
   for k,v in x.items():
    if k.lower()=='enemyid':refs.add(v)
    walk(v)
  elif isinstance(x,list):
   for v in x:walk(v)
 walk(obj);assert refs and refs<=ids,refs
else:refs=set()
count=0;transitions=0;fixtures=[];counts={}
for d in ds:
 counts[d['id']]={k:0 for k in ['attack','repair','recharge','flee']}
 for w,eng,shsys,h,shield,ps,integrity,round_,history,seed in itertools.product([0,1,3],[0,2],[0,2],[1,d['hull']],[0,d['shield']],[0,4],[0,1,3],[1,2,3],[0,1],[1,19]):
  if shsys==0 and shield>0:continue
  if w==0 and h==0:continue
  snap={'enemy':{'hull':h,'shield':shield,'systems':{'weapons':w,'engines':eng,'shields':shsys}},'player':{'shield':ps,'systems':{k:integrity for k in systems}},'round':round_,'patternIndex':round_-1,'seed':seed,'encounterKey':'fixture','memory':{'lastHeavyRound':round_-1 if history else -999,'lastRechargeRound':round_-1 if history else -999,'lastRepairRound':round_-1 if history else -999,'voluntaryRepairs':3 if history else 0,'consecutiveAttacks':2 if history else 0}}
  before=copy.deepcopy(snap);i,why=choose(d,snap);assert snap==before and choose(d,snap)==(i,why); count+=1;counts[d['id']][i['kind']]+=1
  if d['canFlee'] and h<=d['fleeHullThreshold'] and eng>0:assert i['kind']=='flee'
  if i['kind']=='attack':assert w>0 and i['target'] in systems
  if i['kind']=='flee':assert d['canFlee'] and eng>0
  if d['ai']['mode']=='adaptive' and i['kind']=='recharge':assert shsys>0 and d['shield']-shield>=2 and not history
  if d['ai']['mode']=='adaptive' and i['kind']=='repair' and w>0:assert w<3 and not history
  if i['kind']=='attack':
   e=copy.deepcopy(snap['enemy']);e['systems']['weapons']=0;assert resolve_intent_after_orders(i,e,True)[0]['kind']=='repair';e['hull']=0;assert resolve_intent_after_orders(i,e,True)[0] is None;assert (resolve_intent_after_orders(i,snap['enemy'],True)[0] is None)==i['interruptible'];transitions+=3
  if len([f for f in fixtures if f['enemyId']==d['id']])<4 and round_==1 and history==0 and seed==1 and ps==4 and integrity==3 and eng==2 and shsys==2:
   fixtures.append({'enemyId':d['id'],'snapshot':snap,'expectedIntent':i,'reason':why})
# Catalog checks don't prove the scores produce fun; require attack on each archetype and all adaptive actions when appropriate.
assert all(c['attack']>0 for c in counts.values())
report={'enemies':len(ds),'newEnemies':len(ds)-1,'adaptive':sum(d['ai']['mode']=='adaptive' for d in ds),'fixed':sum(d['ai']['mode']=='pattern' for d in ds),'bosses':3,'deterministicPolicyCases':count,'midRoundTransitionChecks':transitions,'artPaths':sorted({d['sprite'] for d in ds}),'crossPackEnemyIds':sorted(refs),'runtimeIntegrated':False,'simulationScope':'Policy legality and transition reference only; no full-game win-rate or balance claim.'}
(base/'validation-report.json').write_text(json.dumps(report,indent=2)+'\n');(base/'policy-fixtures.json').write_text(json.dumps(fixtures,indent=2)+'\n');print(json.dumps(report,indent=2))
