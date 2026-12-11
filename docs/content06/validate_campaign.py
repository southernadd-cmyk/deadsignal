from pathlib import Path
import json,itertools,zipfile,argparse
ROOT=Path(__file__).resolve().parents[2]
D=json.loads((ROOT/'content/dead-signal/campaign.content06.json').read_text())
S=D['sectors']; E=D['encounters']; F=D['finale']; clues=set(F['clues']); factions=set(D['rules']['factionAliases']); variants={v['id']:v for v in F['variants']}
def test(condition,state):
 if 'always' in condition:return condition['always']
 if 'all' in condition:return all(test(c,state) for c in condition['all'])
 if 'any' in condition:return any(test(c,state) for c in condition['any'])
 if 'hasClue' in condition:return condition['hasClue'] in state['clues']
 if 'standingAtLeast' in condition:
  return all(state['standing'][k]>=v for k,v in condition['standingAtLeast'].items())
 if 'hullAtLeast' in condition:return state['hull']>=condition['hullAtLeast']
 if 'workingPoweredWeapons' in condition:return state['weapons']==condition['workingPoweredWeapons']
 raise ValueError(condition)
def paths(sector):
 nodes={n['id']:n for n in sector['nodes']}
 def walk(n,visited,cost):
  assert n not in visited
  v=visited+[n]
  if n==sector['exit']:
   assert not nodes[n]['edges'];yield v,cost;return
  assert nodes[n]['edges'] and len(nodes[n]['edges'])<=3
  for e in nodes[n]['edges']:
   assert e['fuel']>=1
   yield from walk(e['to'],v,cost+[e['fuel']])
 return list(walk(sector['entry'],[],[]))
ids={e['id'] for e in E};assert len(ids)==len(E)==11; assert len(variants)==5
route_count=0
for i,s in enumerate(S):
 assert s['nextSector']==(S[i+1]['id'] if i<2 else None)
 for n in s['nodes']:
  if n['kind']=='story':assert n['reference'] in ids|{F['id']}
 for route,cost in paths(s):
  assert 6<=len(route)<=9 and route.count('dock')==1 and 'gate' in route and 'archive' in route
  assert route.index('dock')<route.index('gate'); assert sum(cost[:route.index('dock')])==2 and sum(cost[route.index('dock'):])==4
  route_count+=1
choices=0; art=set(); enemy_refs=set()
for e in E:
 for sc in e['scenes']:
  assert 2<=len(sc['choices'])<=5 and any(not c['requirements'] and c['outcomes']['fixed']['next']['type']=='resolve' for c in sc['choices'])
  assert len({c['id'] for c in sc['choices']})==len(sc['choices'])
  art.add(sc['art']['path']);choices+=len(sc['choices'])
  for c in sc['choices']:
   for r in c['requirements']:
    if r['type']=='hasClue':assert r['id'] in clues
   o=c['outcomes']['fixed'];assert c['preview'] and o['text']
   for ef in o['effects']:
    if ef['type']=='addClue':assert ef['id'] in clues
    if ef['type']=='resourceDelta' and ef['delta']<0:assert any(r['type']=='minResource' and r['id']==ef['id'] and r['value']>=-ef['delta'] for r in c['requirements'])
   if o['next']['type']=='combat':enemy_refs.add(o['next']['enemyId'])
assert enemy_refs=={s['bossId'] for s in S}
art.add(F['scene']['art']['path']); hit={k:0 for k in variants}; cases=0; fixtures=[]
for bits in itertools.product([False,True],repeat=4):
 cs={k for k,b in zip(sorted(clues),bits) if b}
 for vals in itertools.product(range(-3,4),repeat=3):
  st=dict(zip(sorted(factions),vals))
  for h,w in itertools.product([1,3,4,30],[False,True]):
   state=dict(clues=cs,standing=st,hull=h,weapons=w); results={}
   for c in F['scene']['choices']:
    if not test(c['requirements'],state):continue
    matches=[k for k in c['variantOrder'] if test(variants[k]['condition'],state)];assert matches
    v=matches[0];assert variants[v]['endingId']==c['endingId'];hit[v]+=1;results[c['id']]=v
    if c['id']=='destroy':assert h-3>=1
   assert 'isolate' in results
   assert ('restore' in results)==('source_key' in cs or st['relay_authority']>=2)
   assert ('destroy' in results)==(h>=4 and ('echo_map' in cs or w))
   if cases%1009==0:fixtures.append(dict(state={**state,'clues':sorted(cs)},expected=results))
   cases+=1
assert all(hit.values())
parser=argparse.ArgumentParser();parser.add_argument('--previous-packs',type=Path);args=parser.parse_args()
cross=False
if args.previous_packs:
 def load(n,stem):
  with zipfile.ZipFile(args.previous_packs/f'DEAD_SIGNAL_CONTENT_PACK_{n}.zip') as z:return json.loads(z.read(f'content/dead-signal/{stem}.content{n}.json'))
 c1=load('01','encounters');c3=load('03','factions');c5=load('05','enemies');c2=load('02','crew')
 assert not ids.intersection(e['id'] for e in c1['encounters']);assert not ids.intersection(e['id'] for e in c3['encounters'])
 assert enemy_refs.issubset(e['id'] for e in c5['enemies']);assert c5['sectorBosses']=={s['id']:s['bossId'] for s in S}
 assert factions=={o['standingId'] for o in c3['organisations']};assert len(c2['crew'])==12
 assert set(D['rules']['spoilerGates']).issubset(e['id'] for e in c1['encounters'])
 files=set()
 for p in args.previous_packs.glob('DEAD_SIGNAL_ART_PACK_*.zip'):
  with zipfile.ZipFile(p) as z:files.update(n.removeprefix('public/') for n in z.namelist())
 assert art<=files,(art-files);cross=True
report=dict(status='passed',sectors=len(S),storyEncounters=len(E),authoredChoices=choices+len(F['scene']['choices']),sectorRoutes=route_count,fullCampaignRouteCombinations=4**3,endingStateCases=cases,variantSelectionCounts=hit,crossPackValidation=cross,fixtureCount=len(fixtures),scope='Data, graph and eligibility checks only; no runtime integration or combat balance testing.')
(ROOT/'docs/content06/validation-report.json').write_text(json.dumps(report,indent=2)+'\n');(ROOT/'docs/content06/ending-fixtures.json').write_text(json.dumps(fixtures,indent=2)+'\n');print(json.dumps(report,indent=2))
